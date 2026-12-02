package com.bruno.MyFinances.models.autenticacao;

/**
 * Indica de onde veio o cadastro do usuário.
 * LOCAL  -> cadastro feito com e-mail e senha no próprio MyFinances
 * GOOGLE -> cadastro feito através da conta Google
 *
 * É salvo no banco como texto ('LOCAL' / 'GOOGLE') na coluna usuario.provedor_login.
 */
public enum ProvedorLogin {
    LOCAL,
    GOOGLE
}
