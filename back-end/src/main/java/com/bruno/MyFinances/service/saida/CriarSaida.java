package com.bruno.MyFinances.service.saida;

import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.bruno.MyFinances.dto.saida.SaidaCriadaResponse;
import com.bruno.MyFinances.dto.saida.SaidaRequest;
import com.bruno.MyFinances.models.categoria.Categoria;
import com.bruno.MyFinances.models.saida.Saida;
import com.bruno.MyFinances.repository.autenticacao.TokenLoginRepository;
import com.bruno.MyFinances.repository.saida.SaidaRepository;
import com.bruno.MyFinances.service.cache.CacheUsuarioService;
import com.bruno.MyFinances.service.categoria.CategoriaService;
import com.bruno.MyFinances.service.investimento.InvestimentoService;


/**
 * Cadastro de GASTOS (com categoria).
 * Investimento não é gasto: se a tela antiga enviar tipo INVESTIMENTO, o valor
 * vai para a tabela investimento ("Outros investimentos").
 */
@Service
public class CriarSaida {

    private final SaidaRepository repoSaida;
    private final TokenLoginRepository tokenLoginRepositorio;
    private final CategoriaService categoriaService;
    private final InvestimentoService investimentoService;
    private final CacheUsuarioService cacheUsuario;

    public CriarSaida(SaidaRepository repoSaida,
                      TokenLoginRepository tokenLoginRepositorio,
                      CategoriaService categoriaService,
                      InvestimentoService investimentoService,
                      CacheUsuarioService cacheUsuario) {
        this.repoSaida = repoSaida;
        this.tokenLoginRepositorio = tokenLoginRepositorio;
        this.categoriaService = categoriaService;
        this.investimentoService = investimentoService;
        this.cacheUsuario = cacheUsuario;
    }

    @Transactional
    public SaidaCriadaResponse registrar(SaidaRequest request) {

        String nome = request.getNome() == null ? "" : request.getNome().trim();
        String obs = request.getObservacao() == null ? "" : request.getObservacao().trim();

        String mensagemNome = "";
        String mensagemValor = "";
        String mensagemObs = "";

        boolean nomeCerto = false;
        boolean valorCerto = false;
        boolean obsCerto = false;

        if (nome.isEmpty()) {
            mensagemNome = "O nome da saída não pode ser vazio";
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

        boolean temCodigo = request.getCategoria() != null && !request.getCategoria().isBlank();
        boolean investimentoAntigo = !temCodigo && categoriaService.ehInvestimentoLegado(request.getTipo());

        Optional<Categoria> categoria = temCodigo
                ? categoriaService.resolver(request.getCategoria(), Categoria.GASTO)
                : categoriaService.categoriaDeGastoLegado(request.getTipo());

        String mensagemCategoria = (categoria.isPresent() || investimentoAntigo) ? "" : "Escolha a categoria do gasto.";

        Long idUsuario = tokenLoginRepositorio.getId(request.getToken());

        boolean dadosOk = nomeCerto && valorCerto && obsCerto && request.getData() != null;
        boolean saidaSalva = false;
        String mensagemSucesso = "";

        if (idUsuario == null) {
            mensagemSucesso = "Sessão expirada. Entre novamente.";

        } else if (dadosOk && investimentoAntigo) {
            // Tela antiga escolheu "Investimento": não é gasto
            saidaSalva = investimentoService.registrarDeSaidaAntiga(idUsuario, nome, request.getData(), request.getValor(), obs);
            mensagemSucesso = saidaSalva
                    ? "Investimento registrado com sucesso!"
                    : "Não foi possível registrar esse investimento. Tente novamente.";

        } else if (dadosOk && categoria.isPresent()) {
            try {
                repoSaida.save(new Saida(
                        nome,
                        request.getData(),
                        categoriaService.tipoLegado(categoria.get()),
                        request.getValor(),
                        obs,
                        idUsuario,
                        categoria.get().getId()
                ));
                saidaSalva = true;
                mensagemSucesso = "Saida registrada com sucesso!";
            } catch (Exception e) {
                e.printStackTrace();
                mensagemSucesso = "Não foi possível registrar essa saida. Tente novamente.";
            }

        } else if (!mensagemCategoria.isEmpty()) {
            mensagemSucesso = mensagemCategoria;
        }

        // Gasto ou investimento (tela antiga) gravado: apaga o cache do usuário
        if (saidaSalva) {
            cacheUsuario.limpar(idUsuario);
        }

        return new SaidaCriadaResponse(
                mensagemNome,
                mensagemValor,
                mensagemObs,
                mensagemSucesso,
                nomeCerto,
                valorCerto,
                obsCerto,
                saidaSalva
        ).comMensagemCategoria(mensagemCategoria);
    }
}
