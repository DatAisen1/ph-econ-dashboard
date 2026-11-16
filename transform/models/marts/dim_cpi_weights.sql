-- CPI expenditure weights at (geolocation, commodity) grain. Static
-- reference data - no time dimension, so this is a dimension-style mart.
--
-- weight_value is PSA's published figure: for regions it is a share of
-- the NATIONAL basket (regions partition 100 nationally), not a local
-- basket share. division_share re-normalizes within each geography so
-- its 13 divisions sum to ~100 - the shape the frontend calculator needs
-- to prefill an "official basket" for any region. For PHILIPPINES the
-- two are identical since its ALL ITEMS weight is 100.

select
    geolocation_name,
    commodity_name,
    weight_value,
    weight_value
        / max(case when commodity_name = '0 - ALL ITEMS' then weight_value end)
            over (partition by geolocation_name)
        * 100 as division_share
from {{ ref('stg_psa_weights') }}
