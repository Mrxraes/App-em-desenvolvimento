package com.bruno.saldin.repository.investimento;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import com.bruno.saldin.models.investimento.TaxaReferencia;


public interface TaxaReferenciaRepository extends JpaRepository<TaxaReferencia, Integer> {

    Optional<TaxaReferencia> findByCodigo(String codigo);
}
