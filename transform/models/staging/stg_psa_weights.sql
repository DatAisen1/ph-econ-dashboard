-- Staging: rename/cast ONLY, same rule as stg_wb_observations.sql. No
-- joins, no business logic here.

select
    geolocation_name,
    commodity_name,
    cast(weight_value as double) as weight_value
from {{ source('raw_psa', 'cpi_weights') }}
