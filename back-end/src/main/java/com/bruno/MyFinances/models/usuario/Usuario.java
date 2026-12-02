
package com.bruno.MyFinances.models.usuario;// é necessario declarar esse espaço como um pacote do projeto

import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.math.BigDecimal;
import com.bruno.MyFinances.models.autenticacao.ProvedorLogin;

@Table(name = "usuario")
@Entity // --> Selo do JPA que diz ao hibernate o que essa classe é de fato
public class Usuario {
    @Id
    @GeneratedValue (strategy = GenerationType.IDENTITY) // diz que isso é um Id e que deve ser gerado automaticamente
    private Long id;

    @Email
    @NotBlank
    private String email;

    // Pode ser nula: contas criadas pelo Google só têm senha se o usuário
    // configurar uma (opcional) em Configurações.
    @Column(nullable = true)
    private String senha;

    private String nome_primeiro;
    private String sobrenome;
    private BigDecimal salario;
    @Column(name = "data_nascimento")
    private LocalDate dataNascimento;
    private LocalDateTime data_user_criado;
    private boolean ativo;

    // ID fixo da conta Google (campo "sub" do token do Google).
    // Nulo quando o usuário nunca entrou com o Google (provedor LOCAL).
    // A unicidade é garantida pela constraint uq_usuario_google_id no banco
    // (no PostgreSQL, UNIQUE aceita vários NULL: contas locais não conflitam).
    @Column(name = "google_id", nullable = true, length = 255)
    private String googleId;

    // De onde veio o cadastro: LOCAL (e-mail e senha) ou GOOGLE.
    @Enumerated(EnumType.STRING)
    @Column(name = "provedor_login", length = 20)
    private ProvedorLogin provedorLogin;

    // CADASTRO LOCAL (e-mail e senha) — usado pelo CriarUsuario
    public Usuario(String nome_primeiro, String email, String senha, BigDecimal salario, LocalDate dataNascimento, String sobrenome,  LocalDateTime dataUserCriado, boolean ativo) {

        this.nome_primeiro = nome_primeiro;
        this.sobrenome = sobrenome;
        this.email = email;
        this.senha = senha;
        this.salario = salario;
        this.dataNascimento = dataNascimento;
        this.data_user_criado = dataUserCriado;
        this.ativo = ativo;
        this.googleId = null;
        this.provedorLogin = ProvedorLogin.LOCAL;

    }

    // CADASTRO GOOGLE — sem senha, conta já ativa (o Google já verificou o e-mail)
    public Usuario(String nome_primeiro, String sobrenome, String email, String googleId, LocalDateTime dataUserCriado) {

        this.nome_primeiro = nome_primeiro;
        this.sobrenome = sobrenome;
        this.email = email;
        this.senha = null;
        this.salario = null;
        this.dataNascimento = null;
        this.data_user_criado = dataUserCriado;
        this.ativo = true;
        this.googleId = googleId;
        this.provedorLogin = ProvedorLogin.GOOGLE;

    }

    // Exigido pelo JPA
    protected Usuario() {
    }

    public Long getId() {
        return id;
    }

  
    /*public void exe() throws InterruptedException {
        try {
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("dd/MM/yyyy");
        
        String msg = "| Nome:" + nomeComp + " | Email: " + email + " | Senha: " + senha + " | Salario: " + String.valueOf(salario) + " | Data de Nascimento: " +  String.valueOf(dataNascimento.format(formatter))  + " |";
        digitar.digitar(msg);
        } catch (InterruptedException e) {
            e.printStackTrace();
        }
    } */
}