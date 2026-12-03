package com.bruno.MyFinances.service.entrada;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.bruno.MyFinances.config.CacheConfig;
import com.bruno.MyFinances.dto.entrada.EntradaCriadaResponse;
import com.bruno.MyFinances.dto.entrada.EntradaRequest;
import com.bruno.MyFinances.models.categoria.Categoria;
import com.bruno.MyFinances.models.entrada.Entrada;
import com.bruno.MyFinances.repository.autenticacao.TokenLoginRepository;
import com.bruno.MyFinances.repository.entrada.EntradaRepository;
import com.bruno.MyFinances.service.cache.CacheUsuarioService;
import com.bruno.MyFinances.service.categoria.CategoriaService;
import com.bruno.MyFinances.service.comum.Periodo;


/**
 * Entradas: cadastro (com categoria) e totais do mês.
 */
@Service
public class ServiceEntrada {

    private final EntradaRepository repoEntrada;
    private final TokenLoginRepository tokenLoginRepositorio;
    private final CategoriaService categoriaService;
    private final CacheUsuarioService cacheUsuario;

    public ServiceEntrada(EntradaRepository repoEntrada,
                          TokenLoginRepository tokenLoginRepositorio,
                          CategoriaService categoriaService,
                          CacheUsuarioService cacheUsuario) {
        this.repoEntrada = repoEntrada;
        this.tokenLoginRepositorio = tokenLoginRepositorio;
        this.categoriaService = categoriaService;
        this.cacheUsuario = cacheUsuario;
    }

    // =====================================================
    // TOTAIS DO MÊS (do dia 1 até a data informada)
    // Ordem mantida para as telas atuais:
    //   0 = fixas (sem rendimentos)   → antigo "salário"
    //   1 = variáveis (sem rendimentos) → antigo "extra"
    //   2 = rendimentos de investimentos
    //   3 = total
    //   4 = % em relação ao mês anterior inteiro
    // =====================================================

    public List<BigDecimal> entradaTotal(String token, LocalDateTime data) {

        Long id = tokenLoginRepositorio.getId(token);

        // Cache "dadosEntrada": por usuário e dia (5 min, limpo quando ele grava algo)
        return cacheUsuario.buscar(CacheConfig.DADOS_ENTRADA, id, data.toLocalDate().toString(),
                () -> calcularEntradaTotal(id, data));
    }

    private List<BigDecimal> calcularEntradaTotal(Long id, LocalDateTime data) {

        Periodo periodo = Periodo.doMesAte(data);

        BigDecimal fixas = repoEntrada.somarPorNaturezaSemRendimentos(id, periodo.inicio(), periodo.fim(), Categoria.FIXA);
        BigDecimal variaveis = repoEntrada.somarPorNaturezaSemRendimentos(id, periodo.inicio(), periodo.fim(), Categoria.VARIAVEL);
        BigDecimal rendimentos = repoEntrada.somarPorCodigo(id, periodo.inicio(), periodo.fim(), CategoriaService.RENDIMENTOS_INVESTIMENTOS);
        BigDecimal total = repoEntrada.somarPeriodo(id, periodo.inicio(), periodo.fim());

        Periodo anterior = Periodo.mesAnterior(data);
        BigDecimal totalAnterior = repoEntrada.somarPeriodo(id, anterior.inicio(), anterior.fim());

        List<BigDecimal> resultado = new ArrayList<>();
        resultado.add(nz(fixas));
        resultado.add(nz(variaveis));
        resultado.add(nz(rendimentos));
        resultado.add(nz(total));
        resultado.add(Periodo.variacaoPercentual(nz(total), nz(totalAnterior)));
        return resultado;
    }

    // =====================================================
    // CADASTRO
    // =====================================================

    @Transactional
    public EntradaCriadaResponse registrar(EntradaRequest request) {

        String nome = request.getNome() == null ? "" : request.getNome().trim();
        String obs = request.getObservacao() == null ? "" : request.getObservacao().trim();

        String mensagemNome = "";
        String mensagemValor = "";
        String mensagemObs = "";

        boolean nomeCerto = false;
        boolean valorCerto = false;
        boolean obsCerto = false;

        if (nome.isEmpty()) {
            mensagemNome = "O nome da entrada não pode ser vazio";
        } else if (nome.length() > 255) {
            mensagemNome = "O nome não pode possuir mais de 255 caracteres";
        } else {
            nomeCerto = true;
        }

        if (request.getValor() == null) {
            mensagemValor = "O valor não pode ser vazio.";
        } else if (request.getValor().signum() <= 0) {
            mensagemValor = "O valor deve ser maior que zero.";
        } else {
            valorCerto = true;
        }

        if (obs.isEmpty()) {
            obs = "Sem observações";
            obsCerto = true;
        } else if (obs.length() <= 255) {
            obsCerto = true;
        } else {
            mensagemObs = "A observação não pode possuir mais de 255 caracteres";
        }

        // Categoria: código novo ou, se vazio, o tipo antigo
        Optional<Categoria> categoria = (request.getCategoria() != null && !request.getCategoria().isBlank())
                ? categoriaService.resolver(request.getCategoria(), Categoria.ENTRADA)
                : categoriaService.categoriaDeEntradaLegada(request.getTipo());

        String mensagemCategoria = categoria.isPresent() ? "" : "Escolha a categoria da entrada.";

        // Rendimento: qual investimento rendeu (opcional; "Outros investimentos" se não informado)
        Integer categoriaInvestimentoId = null;
        if (categoria.isPresent() && categoriaService.ehRendimento(categoria.get())) {
            Optional<Categoria> investimento = categoriaService.resolver(request.getCategoriaInvestimento(), Categoria.INVESTIMENTO);
            if (investimento.isEmpty()) {
                investimento = categoriaService.porCodigo(CategoriaService.OUTROS_INVESTIMENTOS);
            }
            categoriaInvestimentoId = investimento.map(Categoria::getId).orElse(null);
        }

        Long idUsuario = tokenLoginRepositorio.getId(request.getToken());

        boolean entradaSalva = false;
        String mensagemSucesso = "";

        if (idUsuario == null) {
            mensagemSucesso = "Sessão expirada. Entre novamente.";
        } else if (nomeCerto && valorCerto && obsCerto && request.getData() != null && categoria.isPresent()) {
            try {
                repoEntrada.save(new Entrada(
                        nome,
                        request.getData(),
                        request.getValor(),
                        obs,
                        idUsuario,
                        categoriaService.tipoLegado(categoria.get()),
                        categoria.get().getId(),
                        categoriaInvestimentoId
                ));
                entradaSalva = true;
                cacheUsuario.limpar(idUsuario);
                mensagemSucesso = "Entrada registrada com sucesso!";
            } catch (Exception e) {
                e.printStackTrace();
                mensagemSucesso = "Não foi possível registrar essa entrada. Tente novamente.";
            }
        } else if (categoria.isEmpty()) {
            mensagemSucesso = mensagemCategoria;
        }

        return new EntradaCriadaResponse(
                mensagemNome,
                mensagemValor,
                mensagemObs,
                mensagemSucesso,
                nomeCerto,
                valorCerto,
                obsCerto,
                entradaSalva
        ).comMensagemCategoria(mensagemCategoria);
    }

    private static BigDecimal nz(BigDecimal valor) {
        return valor == null ? BigDecimal.ZERO : valor;
    }
}
