    package com.bruno.MyFinances.service.senha;
    import java.time.LocalDateTime;

    import org.springframework.stereotype.Service;
import com.bruno.MyFinances.repository.autenticacao.TokenLoginRepository;
import com.bruno.MyFinances.repository.senha.TokenRedefinirSenhaRepository;
import com.bruno.MyFinances.repository.usuario.UsuarioRepository;


    @Service
    public class Password {

        private final UsuarioRepository repositorio;
        private final PasswordCripto criptografarSenha;
        private final TokenRedefinirSenhaRepository tokenRepositorio;
        private final TokenLoginRepository tokenLoginRepositorio;

        public Password( UsuarioRepository repositorio, PasswordCripto criptografarSenha,TokenRedefinirSenhaRepository tokenRepositorio,
                TokenLoginRepository tokenLoginRepositorio) {
            this.repositorio = repositorio;
            this.criptografarSenha = criptografarSenha;
            this.tokenRepositorio = tokenRepositorio;
            this.tokenLoginRepositorio = tokenLoginRepositorio;
        }

        /*public static void confirmarSenha(String senha, String senhaConfirm) throws InterruptedException {
            
            }

        public static void validarTam(String senha, String senhaConfirm) throws InterruptedException {
        
        } */

        /**
         * Mensagem da última validação FEITA NESTA REQUISIÇÃO.
         * Esta classe é uma só para o servidor inteiro: num campo comum, dois usuários
         * ao mesmo tempo podiam receber a mensagem um do outro. O ThreadLocal guarda
         * uma mensagem por requisição (cada uma roda na sua thread), sem mudar quem chama.
         */
        private static final ThreadLocal<String> MENSAGEM = ThreadLocal.withInitial(() -> "");

        public boolean validaSenha(String senha, String senhaConfirm) throws InterruptedException {
            String mensagemParam = "";
            boolean maiuscula = false;
            boolean minuscula = false;
            boolean especial = false;
            boolean algarismo = false;
            boolean espaco = false;
            boolean valida = true;
            boolean verificar = true;

            if ((senha == null || senhaConfirm == null || senha.isEmpty() || senhaConfirm.isEmpty()) && verificar == true) {
                mensagemParam = "A senha não pode ser vazia.";
                valida = false; 
                verificar = false;
            }
            if (!senha.equals(senhaConfirm) && verificar == true) {
                mensagemParam = "As senhas não coincidem.";
                valida = false;
                verificar = false;
            }
            if ((senha.length() < 8 || senha.length() > 64) && verificar == true) {
                mensagemParam = "A senha deve ter no minímo 8 caracteres e no máximo 64.";
                valida = false;
                verificar = false;
            }
        
            for (char c : senha.toCharArray()) {
                if (Character.isUpperCase(c)) {
                    maiuscula = true;
                } else if (Character.isLowerCase(c)) {
                    minuscula = true;
                } else if (Character.isDigit(c)) {
                    algarismo = true;
                } else if (Character.isWhitespace(c)) {
                    espaco = true;   
                } else {
                    especial = true;
                }
            }

            if ((maiuscula == false || minuscula == false || algarismo == false || especial == false || espaco == true) && verificar == true) {
                mensagemParam = "A senha deve ter maiúscula, minúscula, número e caractere especial, sem espaços.";
                valida = false;
                verificar = false;
            }
            setMensagem(mensagemParam);
            return valida;
        }

        public boolean validaSenha(String senha) throws InterruptedException {
            String mensagemParam = "";
            boolean maiuscula = false;
            boolean minuscula = false;
            boolean especial = false;
            boolean algarismo = false;
            boolean espaco = false;
            boolean valida = true;
            boolean verificar = true;

            if ((senha == null || senha.isEmpty()) && verificar == false) {
                mensagemParam = "A senha não pode ser vazia.";
                valida = false;
            }
            if ((senha.length() < 8 || senha.length() > 64) && verificar == true) {
                mensagemParam = "A senha deve ter no minímo 8 caracteres e no máximo 64.";
                valida = false;
                return valida;
            }

            for (char c : senha.toCharArray()) {
                if (Character.isUpperCase(c)) {
                    maiuscula = true;
                } else if (Character.isLowerCase(c)) {
                    minuscula = true;
                } else if (Character.isDigit(c)) {
                    algarismo = true;
                } else if (Character.isWhitespace(c)) {
                    espaco = true;   
                } else {
                    especial = true;
                }
            }

            if ((maiuscula == false || minuscula == false || algarismo == false || especial == false || espaco == true) && verificar == true) {
                mensagemParam = "A senha deve ter maiúscula, minúscula, número, caractere especial, sem espaços e de 8 à 64 caracteres.";
                valida = false;
            }
            setMensagem(mensagemParam);
            return valida;
        }


        public void setMensagem(String msg) {
            MENSAGEM.set(msg == null ? "" : msg);
        }

        public String getMensagem() {
            return MENSAGEM.get();
        }


        /**
         * Troca a senha pelo link do e-mail ("esqueci minha senha").
         * O token do link precisa existir, não ter sido usado e estar no prazo — antes
         * só a abertura do link conferia isso, e o envio da nova senha não.
         * Depois da troca, todas as sessões do usuário são encerradas.
         */
        public boolean redefinirSenha(String token, String senha1, String senha2) {
                    setMensagem("");
                    boolean redefinicaoSucedida = false;
                    try {
                        // 1. O link ainda vale?
                        LocalDateTime expiracao = token == null ? null : tokenRepositorio.getDate(token);
                        boolean usado = token != null && Boolean.TRUE.equals(tokenRepositorio.getUsado(token));
                        if (expiracao == null || usado || !LocalDateTime.now().isBefore(expiracao)) {
                            setMensagem("Link de redefinição inválido ou expirado. Solicite um novo.");
                            return false;
                        }

                        // 2. A senha nova é válida?
                        if (!validaSenha(senha1, senha2)) {
                            return false;
                        }

                        String email = tokenRepositorio.pegarEmailToken(token);
                        Long idUsuario = email == null ? null : repositorio.pegarId(email);
                        if (idUsuario == null) {
                            setMensagem("Não foi possível fazer a alteração. Tente novamente!");
                            return false;
                        }

                        // 3. Precisa ser diferente da atual
                        if (Boolean.TRUE.equals(criptografarSenha.macthSenha(senha1, email))) {
                            setMensagem("A nova senha deve ser diferente da antiga.");
                            return false;
                        }

                        // 4. Grava, queima o link e encerra todas as sessões abertas
                        String senhaHash = criptografarSenha.criptografiaSenha().encode(senha1);
                        int mudou = repositorio.mudarSenha(email, senhaHash);
                        tokenRepositorio.usadoTrue(token);
                        if (mudou == 1) {
                            tokenLoginRepositorio.revogarTodasDoUsuario(idUsuario);
                            redefinicaoSucedida = true;
                        } else {
                            setMensagem("Não foi possível fazer a alteração. Tente novamente!");
                        }

                    } catch (Exception erro) {
                        erro.printStackTrace();
                        // Não devolve detalhes internos do erro para o app
                        setMensagem("Não foi possível fazer a alteração. Tente novamente!");
                    }

        return redefinicaoSucedida;
    }
}