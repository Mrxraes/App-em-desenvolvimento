package com.bruno.MyFinances.Controller;
import com.bruno.MyFinances.repository.CodigoTemporarioRepository;
import com.bruno.MyFinances.repository.TokenLoginRepository;
import com.bruno.MyFinances.repository.UsuarioRepository;
import com.bruno.MyFinances.service.Codigo;
import com.bruno.MyFinances.service.LimiteTentativasLoginService;
import com.bruno.MyFinances.models.TipoTentativaLogin;
import com.bruno.MyFinances.service.Token;
import com.bruno.MyFinances.service.Digitacao;
import com.bruno.MyFinances.service.Email;
import com.bruno.MyFinances.service.EnviarEmail;
import com.bruno.MyFinances.service.Password;
import com.bruno.MyFinances.service.PasswordCripto;
import com.bruno.MyFinances.dto.LoginRequest;
import com.bruno.MyFinances.dto.LoginResponse;
import com.bruno.MyFinances.dto.ValidationRequest;
import com.bruno.MyFinances.dto.ValidationResponse;
import com.bruno.MyFinances.dto.ValidationTokenLoginRequest;
import com.bruno.MyFinances.dto.ValidationTokenLoginResponse;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

import java.math.BigInteger;
import java.time.LocalDateTime;



    @RestController
    @RequestMapping("/api") // cria a porta de entrada para a classe e informa que é uma API
    public class Login {

        private final Email validarEmail;
        private final EnviarEmail enviarEmail;
        private final Password validarSenha;
        private final PasswordCripto senhaMatch;
        private final UsuarioRepository repositorio;
        private final Codigo cod;
        private final Token tokenMethods;
        private final TokenLoginRepository tokenLoginRepositorio;
        private final CodigoTemporarioRepository codigoTemporarioRepository;
        private final LimiteTentativasLoginService limiteTentativas;



        public Login(Email validarEmail,EnviarEmail enviarEmail, Password validarSenha,  PasswordCripto senhaMatch, UsuarioRepository repositorio, Codigo cod, Token criarToken, TokenLoginRepository tokenLoginRepositorio, CodigoTemporarioRepository codigoTemporarioRepository, LimiteTentativasLoginService limiteTentativas) {
            this.codigoTemporarioRepository = codigoTemporarioRepository;
            this.limiteTentativas = limiteTentativas;
            this.validarEmail = validarEmail;
            this.validarSenha = validarSenha;
            this.senhaMatch = senhaMatch;
            this.repositorio = repositorio;
            this.cod = cod;
            this.enviarEmail = enviarEmail;
            this.tokenMethods = criarToken;
            this.tokenLoginRepositorio = tokenLoginRepositorio;
        }

        private String email;
        private String senha;
        private String emailFormatado;
        private String senhaFormatada;
        private String emailExiste;
        private String mensagem;
        private boolean passarPag;
        private boolean senhaIguais;
        private LocalDateTime criado;

        
        @PostMapping("/login")
        public LoginResponse questoesLogin(@RequestBody LoginRequest request, HttpServletRequest http) throws InterruptedException {
            email = "";
            senha = "";
            mensagem = "";
            passarPag = false;
            senhaIguais = false;
            Integer tentativasRestantes = null;

            // =====================================================
            // LIMITE DE TENTATIVAS: 5 falhas em 30 min → 30 min de espera
            // Bloqueado: responde na hora, sem conferir a senha.
            // =====================================================
            String emailDigitado = request.getEmail() == null ? "" : request.getEmail().trim().toLowerCase();
            LimiteTentativasLoginService.Situacao situacao = limiteTentativas.verificarLogin(emailDigitado);

            if (situacao.bloqueado()) {
                emailExiste = "0"; // garante que /enviarEmailAutenticacao não envie código
                return new LoginResponse(
                    false,
                    LimiteTentativasLoginService.mensagemBloqueio(situacao.minutosParaLiberar()),
                    false
                ).comLimite(true, 0, situacao.minutosParaLiberar());
            }

        try
        {

                boolean condicaoSenha = false;
                boolean condicaoEmail = false;
 
                email = request.getEmail();
                emailFormatado = email.trim().toLowerCase();
                validarEmail.validarEmail(emailFormatado);
                condicaoEmail = validarEmail.getValida();
                System.out.println(condicaoEmail);
                if (condicaoEmail == false) {
                    mensagem = validarEmail.getMensagem();
                    System.out.println(mensagem);

                }
                setEmailLogin(validarEmail.getEmailExiste());
                // O e-mail não é mais guardado em memória: a confirmação identifica o usuário pelo token do link.
                
            

        
                senha = request.getSenha();
                senhaFormatada = senha.trim();
                condicaoSenha = validarSenha.validaSenha(senhaFormatada);
                if (condicaoSenha == true && emailExiste.equals("1")) {
                    senhaIguais = senhaMatch.macthSenha(senhaFormatada, emailFormatado); 
                } 
                if (condicaoSenha == false) {
                    mensagem += "\n" + validarSenha.getMensagem();
                }
            
                System.out.println(senhaIguais);
                String ver = getEmailLogin();
                System.out.println(ver);

                // Cuida da passagem para página de verificação
                if (emailExiste.equals("1") && senhaIguais == true) {
                    passarPag = true;
                    // Senha certa: zera as falhas deste e-mail
                    limiteTentativas.limpar(emailFormatado, TipoTentativaLogin.SENHA);
                } else if (emailFormatado.isEmpty() || senhaFormatada.isEmpty()) {
                    mensagem = "E-mail e senha não podem ser vazios."; // resposta pra la
                } else if (condicaoSenha == false) {
                    mensagem = validarSenha.getMensagem();
                } else if (emailExiste.equals("0") || senhaIguais == false || condicaoEmail == false || condicaoSenha == false )
                {
                    // Falha de verdade (senha errada / e-mail que não corresponde): conta para o limite.
                    // Erros de preenchimento (campo vazio, formato) acima NÃO contam.
                    passarPag = false;
                    tentativasRestantes = limiteTentativas.registrarFalha(emailFormatado, ipDaRequisicao(http), TipoTentativaLogin.SENHA);

                    if (tentativasRestantes == 0) {
                        long minutos = LimiteTentativasLoginService.BLOQUEIO.toMinutes();
                        return new LoginResponse(
                            false,
                            "A senha está incorreta ou o e-mail não corresponde. Você errou "
                                + LimiteTentativasLoginService.MAXIMO_FALHAS
                                + " vezes: por segurança, aguarde " + minutos + " minutos para tentar novamente.",
                            false
                        ).comLimite(true, 0, minutos);
                    }

                    mensagem = "A senha está incorreta ou o e-mail não corresponde. "
                        + LimiteTentativasLoginService.mensagemRestantes(tentativasRestantes);
                }
                // Cuida da passagem para a página de verificação
    
        
        } catch (InterruptedException e) 
                {
                    e.printStackTrace();
                }
                
        System.out.println(passarPag);
        boolean perfilAtivo = false;

        if (emailExiste.equals("1")) {
            perfilAtivo = repositorio.perfilAtivo(emailFormatado);
        }

        return new LoginResponse(
            passarPag,
            mensagem,
            perfilAtivo
        ).comLimite(false, tentativasRestantes, 0);
    }

    /** IP de quem chamou (considera proxy/túnel, que informa o IP original no X-Forwarded-For). */
    private static String ipDaRequisicao(HttpServletRequest http) {
        String encaminhado = http.getHeader("X-Forwarded-For");
        if (encaminhado != null && !encaminhado.isBlank()) {
            return encaminhado.split(",")[0].trim();
        }
        return http.getRemoteAddr();
    }

    @PostMapping("/validarEmail") // verifica a igualdade do codigo
    public ValidationResponse validarEmail(@RequestBody ValidationRequest request, HttpServletRequest http) throws InterruptedException {

        // Token LOCAL: antes era um campo da classe e, quando o código estava errado,
        // a resposta devolvia o token do último login bem-sucedido (de qualquer pessoa).
        String token = null;
        String emailDoLogin = emailFormatado;

        // =====================================================
        // LIMITE DE TENTATIVAS DO CÓDIGO: 5 erros em 30 min → 30 min de espera
        // =====================================================
        LimiteTentativasLoginService.Situacao situacao =
                limiteTentativas.verificar(emailDoLogin, TipoTentativaLogin.CODIGO);

        if (situacao.bloqueado()) {
            return new ValidationResponse(
                    false,
                    LimiteTentativasLoginService.mensagemBloqueio(situacao.minutosParaLiberar()),
                    false,
                    null
            ).comLimite(true, 0, situacao.minutosParaLiberar());
        }

        String codigoInput = request.getCodigo();
        LocalDateTime criado = getCodeHora();
        cod.verificarCod(codigoInput, criado);
        boolean loginSucedido = cod.getLoginSucedido();
        String mensagem = cod.getMensagem();
        boolean perfilAtivo = cod.getPerfilAtivo();
        Integer tentativasRestantes = null;

        if (loginSucedido) {
            // Código certo: zera os erros de código deste e-mail
            limiteTentativas.limpar(emailDoLogin, TipoTentativaLogin.CODIGO);
        } else if (cod.getCodigoErrado()) {
            // Só código ERRADO conta (código vencido não é tentativa de adivinhar)
            tentativasRestantes = limiteTentativas.registrarFalha(emailDoLogin, ipDaRequisicao(http), TipoTentativaLogin.CODIGO);

            if (tentativasRestantes == 0) {
                long minutos = LimiteTentativasLoginService.BLOQUEIO.toMinutes();
                return new ValidationResponse(
                        false,
                        "Código inválido. Você errou " + LimiteTentativasLoginService.MAXIMO_FALHAS
                            + " vezes: por segurança, aguarde " + minutos + " minutos para tentar novamente.",
                        false,
                        null
                ).comLimite(true, 0, minutos);
            }

            mensagem = "Código inválido. " + LimiteTentativasLoginService.mensagemRestantes(tentativasRestantes);
        }

        if (loginSucedido && perfilAtivo) {
            // criar Token que sera salvo no celular para requisitar e verificar que aquele usuario ja possui login
            token = tokenMethods.criarTokenLogin(emailDoLogin);
        }

        return new ValidationResponse(loginSucedido, mensagem, perfilAtivo, token)
                .comLimite(false, tentativasRestantes, 0);
    }

    @PostMapping("/enviarEmailAutenticacao") // envia o codigo de 6 digitos
    public void enviarEmail() {
        String emailFormatado = getEmailFormatado();
        String emailExiste = getEmailLogin();
        Boolean senhaIguais = getSenhasIguais();
            if (emailExiste.equals("1") && senhaIguais == true) {
                String primeiro_nome = repositorio.consultarNome(emailFormatado);
                Long id = repositorio.pegarId(emailFormatado);
                String finalidade = "AUTENTICACAO";
                // Invalida só os códigos de login anteriores DESTE usuário
                // (os códigos de outros usuários e de outras finalidades ficam intactos).
                codigoTemporarioRepository.excluirCodigosPorFinalidade(id, finalidade);
                String codigo = cod.criarCod();
                LocalDateTime criadoHora = LocalDateTime.now();
                codigoTemporarioRepository.inserirCod(codigo, criadoHora, BigInteger.valueOf(id), finalidade);
                System.out.println(criadoHora);
                setCodeHora(criadoHora); 
                enviarEmail.enviarEmailAutenticacao(codigo, emailFormatado, "login", primeiro_nome);
            } else {
                System.out.println("Algo fora dos padrões aconteceu.");
            }
    }

    @PostMapping("/validarTokenLogin")
    public ValidationTokenLoginResponse validarTokenLogin(@RequestBody ValidationTokenLoginRequest request) {
        String token = request.getToken();
        boolean tokenValido = tokenMethods.validarToken(token);
        System.out.println(token + " validarTokenLogin"); 
        return new ValidationTokenLoginResponse(tokenValido);
    }



        public String getEmailFormatado() {
            return emailFormatado;
        }

        public String getSenhaFormatada() {
            return senhaFormatada;
        }
        
        public void setEmailLogin(String emailExiste) {
            this.emailExiste = emailExiste;
        }

        public String getEmailLogin() {
            return emailExiste;
        }

        public boolean getSenhasIguais() {
            return senhaIguais;
        }

        public void setCodeHora(LocalDateTime code) {
            this.criado = code;
        }

        public LocalDateTime getCodeHora() {
            return criado;
        }

/*
        public void redefinicao() throws InterruptedException {
            //boolean redefinicao = false;
            digiteEmail();
            String nome = repositorio.consultarNome(emailFormatado);
            boolean sucedida = false;
            if (nome != null) {
                sucedida = validarSenha.redefinirSenha(emailFormatado, nome);
                if (sucedida == true) {
                    digitar.digitar("Alteração de senha bem sucedida, faça login para continuar.");
                    //redefinicao = true;
                } 
*/
         //return redefinicao;
        }