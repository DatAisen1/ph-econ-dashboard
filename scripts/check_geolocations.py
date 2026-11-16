import json

data = json.load(open('web/public/data/ph_commodity.json'))
geolocations = set()
for row in data:
    geolocations.add(row['geolocation_name'])

print('Geolocations in ph_commodity.json:')
for g in sorted(geolocations):
    print(g)
