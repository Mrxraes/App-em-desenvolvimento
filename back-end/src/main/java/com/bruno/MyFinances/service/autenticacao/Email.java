package com.bruno.MyFinances.service.autenticacao;

import java.time.Duration;
import java.time.LocalDateTime;

import org.springframework.stereotype.Service;
import com.bruno.MyFinances.repository.usuario.UsuarioRepository;


@Service
public class Email {

    private final UsuarioRepository existe;
  

    public Email( UsuarioRepository metodosRecebidos) {
        this.existe = metodosRecebidos;

    }

    /**
     * Resultado da última validação FEITA NESTA REQUISIÇÃO.
     * Esta classe é uma só para o servidor inteiro: antes o resultado ficava em campos
     * comuns e, com dois usuários ao mesmo tempo, um podia ler o resultado do outro
     * (inclusive "perfil ativo"). Cada requisição roda na sua própria thread, então o
     * ThreadLocal mantém um resultado separado para cada uma, sem mudar quem chama.
     */
    private record Resultado(boolean valida, String emailExistente, String mensagem, Boolean perfilAtivo) {}

    private static final ThreadLocal<Resultado> RESULTADO =
            ThreadLocal.withInitial(() -> new Resultado(false, null, "", null));

    public void resultado(boolean valida, String existe, String mensagem, Boolean perfilAtivo) {
        RESULTADO.set(new Resultado(valida, existe, mensagem, perfilAtivo));
    }

    public boolean getValida() {
        return RESULTADO.get().valida();
    }

    public String getEmailExiste() {
        return RESULTADO.get().emailExistente();
    }

    public String getMensagem() {
        return RESULTADO.get().mensagem();
    }

    public boolean getAtivo() {
        // null (nenhuma consulta feita ainda / e-mail inexistente) = não ativo.
        // Antes, devolver null como boolean derrubava a requisição (NullPointerException).
        return Boolean.TRUE.equals(RESULTADO.get().perfilAtivo());
    }


    public void validarEmail(String email) throws InterruptedException
    {
        boolean espaco = false;
        boolean pontoDpsArroba = false;
        boolean valida = true;
        String mensagemParam = "";
        int contaArroba = 0;
        
        int indice = email.length() - 1;

        String existeEmail = existe.existeEmail(email);

        if (!email.isEmpty()) {
            if (email.charAt(0) == '@' || email.charAt(indice) == '@') {
                mensagemParam = "O e-mail não pode possuir o caracter '@' no inicío ou no fim.";
                valida = false;
            } 
            if (email.contains("@.") || email.charAt(indice) == '.' || email.contains("..")) {
                mensagemParam = "O e-mail não pode possuir o caracter '.' no inicío, no fim do dominio ou de forma consecutiva.";
                valida = false;
            }
            String emailSemCom = email.replace(".com", "");
            if (emailSemCom.length() <= 3) {
                mensagemParam = "O e-mail não pode possuir mais de três caracteres antes de '.com'.";
                valida = false;
            } 
        
            if (!email.endsWith(".com")) {
                mensagemParam = "O e-mail não pode possuir caracteres depois de '.com'.";
                valida = false;
            } 
            int antesDoArroba = email.indexOf("@");  
            if (antesDoArroba > 63) {
                mensagemParam = "O e-mail não pode possuir mais de 64 caracteres antes de '@'.";
                valida = false;
            } 
            if (email.length() > 254) {
                mensagemParam = "O e-mail não pode possuir mais de 254 caracteres.";
                valida = false;
            } 
                  
            for (char c : email.toCharArray()) {
                    if (Character.isWhitespace(c)) {
                        espaco = true;
                        break;
                    } else if (c == '@') {
                        contaArroba += 1;
                        if (contaArroba > 1) {break;}
                    } else if (contaArroba == 1 && c == '.') {
                        pontoDpsArroba = true;
                        break;
                    }
         
                }  

            if (espaco == true) {
                valida = false;
                mensagemParam = "O e-mail não pode possuir espaços";
            } else if (contaArroba > 1 || contaArroba == 0) {
                //System.out.println(contaArroba);
                valida = false;
                mensagemParam = "O e-mail deve possuir um caracter '@' ";
            } else if (pontoDpsArroba == false) {
                valida = false;
                mensagemParam = "O tipo de dominio é inválido.";
            }

        } else {
            valida = false;
            mensagemParam = "Email não pode ser nulo";
        }

        Boolean perfilAtivo = existe.pegarAtivo(email);

                resultado(valida, existeEmail, mensagemParam, perfilAtivo);
}
//request.getCodigo() -- Entender esse codigo e corrijir para que receba e valide o codigo, o envio deve ficar responsavel pelo LOGIN
   


    
}