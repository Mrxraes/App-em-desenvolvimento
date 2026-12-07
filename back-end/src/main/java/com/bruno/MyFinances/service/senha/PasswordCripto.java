package com.bruno.MyFinances.service.senha;

import org.springframework.stereotype.Service;
import org.springframework.security.crypto.bcrypt.BCrypt;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import com.bruno.MyFinances.repository.usuario.UsuarioRepository;

/**
 * PasswordCripto
 */
@Service
public class PasswordCripto {

    private final UsuarioRepository metodos;

    public PasswordCripto(UsuarioRepository metRecebidos) {
        metodos = metRecebidos;
    }

    public PasswordEncoder criptografiaSenha() {
        return new BCryptPasswordEncoder();
    }


    public boolean macthSenha(String senha, String email) {
        
        boolean senhaMatch = false;
        String senhaHashBanco =  metodos.consultarSenha(email);
        // Conta sem senha (criada pelo Google): não há o que comparar.
        // Sem esta checagem o BCrypt lança "salt cannot be null" (erro 500).
        if (senha == null || senhaHashBanco == null || senhaHashBanco.isBlank()) {
            return false;
        }
        if (BCrypt.checkpw(senha, senhaHashBanco)) {
                senhaMatch = true;
        }
        // Nunca registrar senha, hash ou resultado em log
        return senhaMatch;
    }    
}
