import json

data = json.load(open('web/public/data/ph_commodity.json'))
commodities = set()
for row in data:
    for k in row.keys():
        if k not in ['date', 'geolocation_name']:
            commodities.add(k)

print('Commodities in ph_commodity.json:')
for c in sorted(commodities):
    print(c)
