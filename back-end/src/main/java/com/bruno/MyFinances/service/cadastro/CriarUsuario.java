package com.bruno.MyFinances.service.cadastro;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;


import org.springframework.stereotype.Service;
import com.bruno.MyFinances.models.usuario.Usuario;
import com.bruno.MyFinances.repository.usuario.UsuarioRepository;



@Service
public class CriarUsuario {

    private final UsuarioRepository repositorio;

    public CriarUsuario(UsuarioRepository repositorioRecebido) {
        this.repositorio = repositorioRecebido;
    }

    /**
     * Salva o usuário e devolve se deu certo.
     * O resultado é devolvido direto (antes ficava num campo da classe, que é uma só
     * para o servidor inteiro: um cadastro podia ler o resultado de outro).
     */
    //1implementar o CEP
    public boolean criarUser(String nome_primeiro, String email, String senha, BigDecimal salario, LocalDate dataNascimento, String sobrenome, LocalDateTime dateHoraCriado, boolean ativo) {
        Usuario criarUser = new Usuario(nome_primeiro, email, senha, salario, dataNascimento, sobrenome, dateHoraCriado, ativo);
        try
        {
            repositorio.save(criarUser);
            return true;
        }
        catch (Exception e)
        {
            e.printStackTrace();
            return false;
        }
    }

}