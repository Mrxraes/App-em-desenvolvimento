package com.bruno.MyFinances.controller.usuario;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;


import jakarta.mail.MessagingException;


import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import com.bruno.MyFinances.dto.usuario.AtualizarDadosRequest;
import com.bruno.MyFinances.dto.usuario.DadosPessoaisRequest;
import com.bruno.MyFinances.dto.usuario.DadosPessoaisResponse;
import com.bruno.MyFinances.dto.usuario.DadosPessoaisResponseStatus;
import com.bruno.MyFinances.dto.usuario.DefinirSenhaRequest;
import com.bruno.MyFinances.dto.usuario.EnviarCodigoAlteracaoRequest;
import com.bruno.MyFinances.dto.usuario.StatusSenhaResponse;
import com.bruno.MyFinances.dto.usuario.UserRequest;
import com.bruno.MyFinances.dto.usuario.UserResponse;
import com.bruno.MyFinances.dto.usuario.ValidarCodigoAlteracaoRequest;
import com.bruno.MyFinances.service.usuario.UserService;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class User {


    private final UserService userService;
    

    public User(UserService userService) {
        this.userService = userService;
    }


    @PostMapping("/getNameUser")
    public UserResponse getName(@RequestBody UserRequest request) {

        String nome = userService.getNomeUser(request.getToken());

        System.out.println(nome);

        return new UserResponse(nome);
    }

       //////////////////////////////
    // CARREGAR DADOS PESSOAIS
    //////////////////////////////
    /// 
    /// 
    @PostMapping("/dadosPessoais")
    public DadosPessoaisResponse carregarDadosPessoais(
            @RequestBody DadosPessoaisRequest request
    ) {

        System.out.println("Cheguei ");

        List<Object[]> dados = userService.carregarDadosPessoais(
                request.getToken()
        );

        if (dados == null || dados.isEmpty()) {
            throw new RuntimeException("Dados do usuário não encontrados.");
        }

        Object[] usuario = dados.get(0);

        return new DadosPessoaisResponse(
                (String) usuario[0],
                (String) usuario[1],
                (String) usuario[2],
                usuario[3] != null ? usuario[3].toString() : null,
                usuario[4] != null ? usuario[4].toString() : "0"
        );
    }

    //////////////////////////////
    // ENVIAR CÓDIGO
    //////////////////////////////

    
    @PostMapping("/enviarCodigoAlteracao")
    public DadosPessoaisResponseStatus enviarCodigoAlteracao(
            @RequestBody EnviarCodigoAlteracaoRequest request
    ) throws MessagingException {

        return userService.enviarCodigoAlteracao(
                request.getToken(),
                request.getCampo()
        );

    }

    //////////////////////////////
    // VALIDAR CÓDIGO
    //////////////////////////////

    @PostMapping("/validarCodigoAlteracao")
    public DadosPessoaisResponseStatus validarCodigoAlteracao(
            @RequestBody ValidarCodigoAlteracaoRequest request
    ) {

        return userService.validarCodigoAlteracao(
                request.getToken(),
                request.getCodigo(),
                request.getCampo()
        );

    }


    //////////////////////////////
    // ATUALIZAR DADOS
    //////////////////////////////

    @PostMapping("/atualizarDados")
    public DadosPessoaisResponseStatus atualizarDados(
            @RequestBody AtualizarDadosRequest request
    ) {

        return userService.atualizarDados(
                request.getToken(),
                request.getCampo(),
                request.getNovoValor(),
                request.getCodigo()
        );

    }
         
        //////////////////////////////
        // SOLICITAR ALTERAÇÃO DE SENHA
        //////////////////////////////

        @PostMapping("/solicitarAlteracaoSenha")
        public DadosPessoaisResponseStatus solicitarAlteracaoSenha(
                @RequestBody Map<String, String> request
        ) throws MessagingException {

                System.out.println("SOLICITAR");

        return userService.solicitarAlteracaoSenha(
                request.get("token"),
                request.get("senhaAtual"),
                request.get("novaSenha"),
                request.get("confirmarSenha")
        );
        }


        //////////////////////////////
        // CONFIRMAR ALTERAÇÃO DE SENHA
        //////////////////////////////

        @PostMapping("/confirmarAlteracaoSenha")
        public DadosPessoaisResponseStatus confirmarAlteracaoSenha(
                @RequestBody Map<String, String> request
        ) {

        System.out.println( request.get("novaSenha") + " NOVA SENHA");
        System.out.println( request.get("confirmarSenha") + " confirmarSenha");

                System.out.println("CONFIRMAR");
        

        return userService.confirmarAlteracaoSenha(
                request.get("token"),
                request.get("codigo"),
                request.get("novaSenha")
        );
        }

        //////////////////////////////
        // SENHA OPCIONAL (contas Google)
        //////////////////////////////

        // A conta tem senha? De onde veio o cadastro?
        @PostMapping("/statusSenha")
        public StatusSenhaResponse statusSenha(@RequestBody UserRequest request) {
                return userService.statusSenha(request.getToken());
        }

        // Define a senha de uma conta que ainda não tem
        @PostMapping("/definirSenha")
        public DadosPessoaisResponseStatus definirSenha(@RequestBody DefinirSenhaRequest request) {
                return userService.definirSenha(
                        request.getToken(),
                        request.getNovaSenha(),
                        request.getConfirmarSenha()
                );
        }

}


