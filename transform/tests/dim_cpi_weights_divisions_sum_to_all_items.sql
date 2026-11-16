-- Singular test: per geolocation, the 13 top-level division weights must
-- sum to that geolocation's ALL ITEMS weight.
--
-- Note this is NOT "sum to 100" - that assumption is wrong for regions.
-- Regional weight_values are shares of the NATIONAL basket (NCR's
-- divisions sum to ~20.29 because NCR is ~20.29% of national spend), so
-- the correct invariant is divisions_sum = all_items_weight per geo.
-- On real data the deviation is pure float noise (max ~3.6e-15); 0.001
-- is far above that but tight enough to catch a broken export.

with sums as (
    select
        geolocation_name,
        sum(case when commodity_name <> '0 - ALL ITEMS' then weight_value else 0 end) as division_sum,
        max(case when commodity_name = '0 - ALL ITEMS' then weight_value end) as all_items_weight
    from {{ ref('dim_cpi_weights') }}
    group by geolocation_name
)

select *
from sums
where abs(division_sum - all_items_weight) > 0.001
