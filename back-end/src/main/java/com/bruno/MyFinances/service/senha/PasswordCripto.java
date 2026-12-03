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
        String emailExiste = metodos.existeEmail(email);
        String senhaHashBanco =  metodos.consultarSenha(email);
        if (BCrypt.checkpw(senha, senhaHashBanco)) {
                senhaMatch = true;
        }
        // Nunca registrar senha, hash ou resultado em log
        return senhaMatch;
    }    
}
