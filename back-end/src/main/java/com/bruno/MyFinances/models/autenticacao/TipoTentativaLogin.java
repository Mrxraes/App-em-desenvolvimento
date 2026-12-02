package com.bruno.MyFinances.models.autenticacao;

/** Em que etapa do login a tentativa falhou (coluna tentativa_login.tipo). */
public enum TipoTentativaLogin {
    /** Senha errada (ou e-mail que não corresponde) em POST /api/login */
    SENHA,
    /** Código de 6 dígitos errado em POST /api/validarEmail */
    CODIGO
}
