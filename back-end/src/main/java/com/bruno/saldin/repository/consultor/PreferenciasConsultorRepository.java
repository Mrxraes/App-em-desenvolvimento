package com.bruno.saldin.repository.consultor;

import org.springframework.data.jpa.repository.JpaRepository;

import com.bruno.saldin.models.consultor.PreferenciasConsultor;

/** Preferências do consultor; o id é o próprio id do usuário. */
public interface PreferenciasConsultorRepository extends JpaRepository<PreferenciasConsultor, Long> {
}
