package com.bruno.MyFinances.service.cadastro;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;


import org.springframework.stereotype.Service;
import com.bruno.MyFinances.models.usuario.Usuario;
import com.bruno.MyFinances.repository.usuario.UsuarioRepository;



@Service
public class CriarUsuario {

    public boolean salvo;

    private final UsuarioRepository repositorio;

    public CriarUsuario(UsuarioRepository repositorioRecebido) {
        this.repositorio = repositorioRecebido;
    }

    //1implementar o CEP
    public void criarUser(String nome_primeiro, String email, String senha, BigDecimal salario, LocalDate dataNascimento, String sobrenome, LocalDateTime dateHoraCriado, boolean ativo) {
        Usuario criarUser = new Usuario(nome_primeiro, email, senha, salario, dataNascimento, sobrenome, dateHoraCriado, ativo);
        try 
        {
            repositorio.save(criarUser);
            setUserSalvo(true);
        } 
        catch (Exception e) 
        {
            e.printStackTrace();
            setUserSalvo(false);
        }
    }

    public void setUserSalvo(boolean valor) {
        this.salvo = valor;
    }

    public boolean getUserSalvo() {
        return salvo;
    }

}