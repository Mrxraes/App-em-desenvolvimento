package com.bruno.MyFinances.service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;

import org.springframework.stereotype.Service;

import com.bruno.MyFinances.repository.CodigoTemporarioRepository;

@Service
public class Codigo {


    private final CodigoTemporarioRepository codigoTemporarioRepository;
    private final Email emailService;

    public Codigo(CodigoTemporarioRepository codigoTemporarioRepository, Email emailService) {
        this.codigoTemporarioRepository = codigoTemporarioRepository;
        this.emailService = emailService;
    }

    private  String codigo;

    public String criarCod() {

    String[] algarismo = {"0", "1", "2", "3", "4", "5", "6", "7", "8", "9"};

    codigo = "";

    ArrayList<String> letras = new ArrayList<>();

    for (int i = 0; i <= 5; i++) {

    String numeroAleatorio = algarismo[(int) (Math.random() * 9)];
    letras.add(numeroAleatorio);
        
        codigo += letras.get(i);
    }
    //System.out.println(codigo);
    return codigo;
    }

    private boolean loginSucedido;
    private String mensagem;
    private boolean perfilAtivo;
    private boolean codigoErrado; // true só quando o código digitado não confere (conta para o limite)

        public void verificarCod(String code, LocalDateTime criado) {
            // Zera o resultado a cada verificação. Antes, um código certo porém VENCIDO
            // não preenchia nada e valia o resultado da verificação anterior.
            loginSucedido = false;
            codigoErrado = false;
            mensagem = "";

            String digitarCod = code == null ? "" : code.trim();
            perfilAtivo = emailService.getAtivo();

            if (criado == null) {
                mensagem = "Solicite um novo código para continuar.";
                return;
            }

            // (Sem prints aqui: o código correto não pode aparecer no terminal.)
            String codigoTable = codigoTemporarioRepository.pegarCod(codigo, criado);

                LocalDateTime agora = LocalDateTime.now();
                Duration tempo = Duration.between(criado, agora);

                if (!digitarCod.equalsIgnoreCase(codigoTable)) {
                    codigoErrado = true;
                    mensagem = "Código inválido. Tente novamente! ";
                } else if (tempo.toSeconds() > 600) {
                    mensagem = "Código expirado! Solicite um novo código.";
                } else {
                    loginSucedido = true;
                    mensagem = "Login bem sucedido!";
                }
                
                /*
                } else if (digitarCod.equals("ENVIAR") || codigoExpirado == true) {
                    //digitar.digitar("Um n ovo email com seu código foi enviado.");
                    codigo = criarCod.criarCod();
                    existe.inserirCod(codigo);
                    codigoTable =  existe.pegarCod(codigo);
                    enviarEmail.enviarEmailAutenticacao(codigoTable, email, cadsLogin, nome);
                    codigoExpirado = false;
                 */
            
                
            if (loginSucedido == true) {
                // Apaga só o código que foi usado neste login
                codigoTemporarioRepository.excluirCodigoAutenticacao(codigo, criado);
            }
            
    }

    public boolean getLoginSucedido() {
        return loginSucedido;
    }

    public String getMensagem() {
        return mensagem;
    }

    public boolean getCodigoErrado() {
        return codigoErrado;
    }

    
    public boolean getPerfilAtivo() {
        return perfilAtivo;
    }
}
