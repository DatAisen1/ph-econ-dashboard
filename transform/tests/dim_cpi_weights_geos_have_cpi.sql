-- Singular test: every geolocation covered by the CPI weights must have
-- CPI observations to weight. Direction is deliberate (weights -> fact):
-- the reverse cannot hold because NIR exists in the CPI series but has
-- NO published weights (region created 2024, after the 2018 base).
--
-- Name normalization: raw_psa.cpi_observations keeps PSA's raw ".."
-- prefix on regional names; the weights source strips it. The frontend
-- join happens on normalized names, so the test compares normalized
-- forms - ltrim(., '.') removes the leading dots on the fact side.

select distinct w.geolocation_name
from {{ ref('dim_cpi_weights') }} w
where w.geolocation_name not in (
    select ltrim(geolocation_name, '.')
    from {{ ref('fact_ph_detail') }}
)
