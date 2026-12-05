# Builds content/vehicles.json from the catalogue fitment lists (content/products/*.json "applications").
# Every row = one catalogue mention: display name | brand | type | MODEL | fuel | exact catalogue words.
# Only names spelt clearly in the catalogue are used. Spelling fixed for display (Elantra -> Elantra),
# the raw catalogue text is kept in "as" so it can be checked. Unclear entries are left out on purpose
# (HM Cadia, HM Sports, Opel A-Star (D), Lotia, Pushpak, Standard 9T, Man Force Clumper, Swaraj Fire Tender,
# San Strom, Amient, Velsatis, BMW 800 Series, Bajaj Excel, Rider, Pal, 118 Ne/339) - they stay on the model pages.
# Run: python3 tools/build_vehicles.py   (Growvia, 23-11-2026)
import json, re, pathlib

ROWS = r"""
# ---------- 38B20 ----------
Maruti Alto 800|Maruti Suzuki|car|38B20||Maruti Alto 800
Maruti Alto K10|Maruti Suzuki|car|38B20||Alto K10
Maruti Eeco|Maruti Suzuki|car|38B20|P|Eeco (P)
Maruti Zen|Maruti Suzuki|car|38B20||Zen
Maruti Zen Estilo|Maruti Suzuki|car|38B20|P|Estillo (P)
Maruti Esteem|Maruti Suzuki|car|38B20||Esteem
Maruti Omni|Maruti Suzuki|car|38B20|AC|Omni (AC)
Maruti Alto|Maruti Suzuki|car|38B20||Alto
Maruti Wagon R|Maruti Suzuki|car|38B20||Wagon-r Swift (P)
Maruti Swift|Maruti Suzuki|car|38B20|P|Wagon-r Swift (P)
Maruti Swift Dzire|Maruti Suzuki|car|38B20|P|Swift Dezire (P)
Maruti SX4|Maruti Suzuki|car|38B20||Sx4 Baleno
Maruti Baleno|Maruti Suzuki|car|38B20||Sx4 Baleno
Maruti A-Star|Maruti Suzuki|car|38B20||A-Star
Mitsubishi Lancer|Mitsubishi|car|38B20|P|Lancer (P)
Honda City|Honda|car|38B20||Honda city
Tata Indica|Tata|car|38B20|P|Indica (P)
Tata Indigo|Tata|car|38B20|P|Indigo (P)
Toyota Corolla|Toyota|car|38B20||Corolla
Toyota Innova|Toyota|car|38B20|P|Innova (P)
Maruti Gypsy|Maruti Suzuki|car|38B20||Gypsy
Tata Ace|Tata|truck|38B20||Tata Ace
Hyundai i10|Hyundai|car|38B20|P|Hyundai i10 Eon (P)
Hyundai Eon|Hyundai|car|38B20|P|Hyundai i10 Eon (P)
Hyundai Verna|Hyundai|car|38B20||Hyundai Verna
Hyundai Santro|Hyundai|car|38B20||Santro
Hyundai Accent|Hyundai|car|38B20||Accent
Piaggio Ape|Piaggio|three-wheeler|38B20||Piaggio Ape 601, 501
Toyota Etios Liva|Toyota|car|38B20||Toyota Etios liva
Honda genset (Shriram Honda)|Honda|equipment|38B20||Sriram Honda Genset
Toyota Corolla Altis|Toyota|car|38B20|P|Altis (P)
Maruti Ertiga|Maruti Suzuki|car|38B20|P|Ertiga (P)
Nissan Sunny|Nissan|car|38B20|P|Nissan Sunny (P)
Daewoo Matiz|Daewoo|car|38B20||Matiz
Chevrolet Spark|Chevrolet|car|38B20||Spark
# ---------- 55B24 ----------
Hyundai Elantra|Hyundai|car|55B24||Hyundai Elantra
Hyundai Accent|Hyundai|car|55B24|P|Accent (P)
Hyundai Accent Viva|Hyundai|car|55B24|P|Viva (P)
Hyundai Xcent|Hyundai|car|55B24|P|Xcent (P)
Hyundai Getz|Hyundai|car|55B24||Getz
Maruti Versa|Maruti Suzuki|car|55B24||Suzuki Versa
Maruti Grand Vitara|Maruti Suzuki|car|55B24||Grand Vitara
Chevrolet Forester|Chevrolet|car|55B24||Cheve- Forester
Honda CR-V|Honda|car|55B24||Honda CRV
Honda Civic|Honda|car|55B24||Civic
Honda Accord|Honda|car|55B24||Accord
Toyota Corolla Altis|Toyota|car|55B24|P|Altis (P)
Maruti SX4|Maruti Suzuki|car|55B24|AT|Maruti SX4 (AT)
Maruti Kizashi|Maruti Suzuki|car|55B24|P|Kizashi (P)
# ---------- 80D26 ----------
HM Ambassador|Hindustan Motors|car|80D26|P|Ambassador (P)
Tata Indica|Tata|car|80D26|D|Indica (D)
Tata Indigo Marina|Tata|car|80D26|D|Indigo Marina (D)
Hyundai Accent|Hyundai|car|80D26|D|Accent (D)
Toyota Qualis|Toyota|car|80D26|D|Qualis (D)
Mahindra Thar|Mahindra|car|80D26|D|Thar(D)
Mahindra Xylo|Mahindra|car|80D26||Xylo
Mahindra Scorpio|Mahindra|car|80D26||Scorpio
Fiat Uno|Fiat|car|80D26|D|Fiat-Uno (D)
Fiat Palio|Fiat|car|80D26|D|Palio (D)
Chevrolet Optra|Chevrolet|car|80D26||Cheve- Optra
Chevrolet Optra Magnum|Chevrolet|car|80D26|D|Magnum (D)
Atul Shakti 3-wheeler|Atul|three-wheeler|80D26|D|Atul Shakti 3 Wheeler (D)
Bajaj 3-wheeler|Bajaj|three-wheeler|80D26||Bajaj Auto 3 Wheeler
Chevrolet Tavera|Chevrolet|car|80D26|D|Chevrolet Tavera (D)
Fiat Petra|Fiat|car|80D26|D|Fiat Petra/Linea (D)
Fiat Linea|Fiat|car|80D26|D|Fiat Petra/Linea (D)
Fiat Palio Adventure|Fiat|car|80D26|D|Adventure Sport (D)
Fiat Palio|Fiat|car|80D26|P|Palio SI 1.6/Adventure Sport 1.6 (P)
Fiat Palio Adventure|Fiat|car|80D26|P|Palio SI 1.6/Adventure Sport 1.6 (P)
Fiat Punto|Fiat|car|80D26|D|Punto (D)
Force Minidor 3-wheeler|Force Motors|three-wheeler|80D26|D|Force Motors 3 Wheelers Minidoor Goods/ Passenger (D)
Force Balwan tractor|Force Motors|tractor|80D26|D|Force Tractor Balwan 300/dx25 (D)
HM Ambassador|Hindustan Motors|car|80D26|CNG|HM Ambassador Isu, Zu/grand/av/gc Isuzu (CNG)
ITL Mustang tractor|ITL (Sonalika)|tractor|80D26|D|ITL Tractor-Mustang 450/750 (D)
Mahindra Champion 3-wheeler|Mahindra|three-wheeler|80D26||M&M 3 Wheeler Champion Passenger/Goods
Vikram 3-wheeler (Scooters India)|Scooters India|three-wheeler|80D26|D/LPG|Scooter India Ltd 3 Wheeler Vikram 750/450/600 (D)/LPG
Vikram 3-wheeler (Scooters India)|Scooters India|three-wheeler|80D26|P/LPG|Vikram-1500/1000 (P)/LPG
Toyota Innova|Toyota|car|80D26|D|Innova (D)
Hyundai Elantra|Hyundai|car|80D26|P|Hyundai Elantra (P)
Hyundai Verna|Hyundai|car|80D26|D|Verna (D)
HM Contessa|Hindustan Motors|car|80D26|P|Centessa (P)
Nissan Terrano|Nissan|car|80D26|P|Nissan Terrano (P)
Mitsubishi Pajero|Mitsubishi|car|80D26|D|Pajero (D)
# ---------- 105D31 ----------
Tata Mobile|Tata|car|105D31||Tata Mobile
Tata Safari Dicor|Tata|car|105D31|D|Safari Dicore
Tata Aria|Tata|car|105D31|D|Aria (D)
Tata Sierra|Tata|car|105D31||Sierra
Tata Winger|Tata|car|105D31||Winger
Tata 207 DI|Tata|truck|105D31||207DI
Tata 407|Tata|truck|105D31||407
Mahindra Armada|Mahindra|car|105D31||M&M Armada
Mahindra Commander|Mahindra|car|105D31||Commander Max
Mahindra Marshal|Mahindra|car|105D31||Marshal
Mahindra Scorpio|Mahindra|car|105D31||Scorpio
Mahindra Bolero|Mahindra|car|105D31||Bolero
Tata Sumo|Tata|car|105D31||Sumo
Mahindra Bolero Camper|Mahindra|car|105D31||Bolero Camper
Eicher 10-series LCV trucks|Eicher|truck|105D31||Eicher-10.50
HM Ambassador|Hindustan Motors|car|105D31|D|Ambassador (D)
Force Trekker|Force Motors|car|105D31||Trekker
Force Trax|Force Motors|car|105D31||Trax
TAFE tractor|TAFE|tractor|105D31||Tafe Tractors
Sonalika tractor|Sonalika|tractor|105D31||Sonalika Tractor
Escorts tractor|Escorts|tractor|105D31||Escort Tractor
Mitsubishi Lancer|Mitsubishi|car|105D31|D|Lancer (D)
Swaraj Mazda truck & bus|Swaraj Mazda|truck|105D31||Swaraj Mazda
Action crane|Action Construction|equipment|105D31||Action Cranes
ACE tractor|ACE|tractor|105D31||Ace Tractor
Ashok Leyland Bison|Ashok Leyland|truck|105D31||Haulage-bison
Ashok Leyland Comet|Ashok Leyland|truck|105D31||Comet 1611
Ashok Leyland Tusker|Ashok Leyland|truck|105D31||Tusker Super 1616
Ashok Leyland Hippo|Ashok Leyland|truck|105D31||Hippo Haulage Tractor
Eicher 10-series LCV trucks|Eicher|truck|105D31||Dyne/Canter Eicher LCV-10.50/10.59/10.60/10.70/10.75/10.90/10.95/mcv-11.10
Eicher tractor|Eicher|tractor|105D31||Eicher Tractor-312/364/368/380/485
Force tractor|Force Motors|tractor|105D31||Force Tractors
Ford Endeavour|Ford|car|105D31|D|Ford Endeavour (D)
Indo Farm tractor|Indo Farm|tractor|105D31||Indo FarmTractor
New Holland tractor|New Holland|tractor|105D31||New Holland Tractor
Preet tractor|Preet|tractor|105D31||Preet Tractors
Standard tractor|Standard|tractor|105D31||Standard Tractor
Tata Xenon|Tata|car|105D31||Tata Xenon
Hyundai Terracan|Hyundai|car|105D31|D|Hyundai Terracon (D)
HM Contessa|Hindustan Motors|car|105D31|D|Contessa (D)
Mitsubishi Montero|Mitsubishi|car|105D31||Montero
Mahindra XUV500|Mahindra|car|105D31||Xuv-500
Toyota Land Cruiser Prado|Toyota|car|105D31||Prado
Hyundai Santa Fe|Hyundai|car|105D31|D|Senta Fe (D)
# ---------- 115E41 ----------
Mahindra Jeep|Mahindra|car|115E41||Mahindra Jeep
Escorts tractor|Escorts|tractor|115E41||Escort Tractors
Eicher 10-series LCV trucks|Eicher|truck|115E41||Eicher 10.50/10.70
Force Traveller|Force Motors|bus|115E41||Traveller
Swaraj Mazda truck & bus|Swaraj Mazda|truck|115E41||Swaraz Mazda
JCB machines|JCB|equipment|115E41||JCB Ashok Leyland Haulage Cargo
Ashok Leyland trucks|Ashok Leyland|truck|115E41||JCB Ashok Leyland Haulage Cargo
CLAAS combine harvester|CLAAS|equipment|115E41||Class India Harvaster Combine
Eicher tractor|Eicher|tractor|115E41||Eicher Tractor
John Deere tractor|John Deere|tractor|115E41||John Deere Tractors
L&T vibratory compactor|L&T|equipment|115E41||L&T Vibratory Compactor
Swaraj tractor|Swaraj|tractor|115E41||Swaraj Tractors
New Holland tractor|New Holland|tractor|115E41||New Holland Tractors
# ---------- 95E41 ----------
Mahindra Jeep|Mahindra|car|95E41||Mahindra Jeep
Escorts tractor|Escorts|tractor|95E41||Escort Tractor
Eicher 10-series LCV trucks|Eicher|truck|95E41||Eicher 10.50 Ford Tractors
Ford tractor|Ford|tractor|95E41||Eicher 10.50 Ford Tractors
Sonalika tractor|Sonalika|tractor|95E41||Sonalika Tractors
HM Ambassador|Hindustan Motors|car|95E41|CNG|Ambassador (CNG)
Indo Farm tractor|Indo Farm|tractor|95E41||Indo Farm Tractors
JCB machines|JCB|equipment|95E41||JCB P-99 Cranes
John Deere tractor|John Deere|tractor|95E41||John Deere Tractors
Mahindra tractor|Mahindra|tractor|95E41||M&M Tractor
New Holland tractor|New Holland|tractor|95E41||New Holland Tractors
Preet tractor|Preet|tractor|95E41||Preet Tractors
Generator & DG set|Generator|equipment|95E41||Ruston Greaves Gensets
Standard tractor|Standard|tractor|95E41||Standard Tractors
# ---------- N135 ----------
Ashok Leyland Hippo|Ashok Leyland|truck|N135||Ashok Leyland- Hippo/beaver/viking
Ashok Leyland Beaver|Ashok Leyland|truck|N135||Ashok Leyland- Hippo/beaver/viking
Ashok Leyland Viking bus|Ashok Leyland|bus|N135||Ashok Leyland- Hippo/beaver/viking
Eicher 10-series LCV trucks|Eicher|truck|N135||Eicher-10.70/11.10
Generator & DG set|Generator|equipment|N135||Generators
Tata 608|Tata|truck|N135||Tata-608, 709, LPT 709E, 807, 1109
Tata 709|Tata|truck|N135||Tata-608, 709, LPT 709E, 807, 1109
Tata 807|Tata|truck|N135||Tata-608, 709, LPT 709E, 807, 1109
Tata 1109|Tata|truck|N135||Tata-608, 709, LPT 709E, 807, 1109
JCB machines|JCB|equipment|N135||JCB
# ---------- N160 ----------
Ashok Leyland bus|Ashok Leyland|bus|N160||Ashok Leyland & Tata Passenger Buses
Tata bus|Tata|bus|N160||Ashok Leyland & Tata Passenger Buses
Dumper|Dumper|equipment|N160||Dumpers
Generator & DG set|Generator|equipment|N160||Generators
Excavator & earth mover|Earth mover|equipment|N160||Excavators
L&T Poclain excavator|L&T|equipment|N160||L&T Poclain
Caterpillar loader|Caterpillar|equipment|N160||Caterpillar India Loaders
Swaraj Mazda truck & bus|Swaraj Mazda|bus|N160||Swaraj Mazda Buses
# ---------- N180 ----------
Tata LPT trucks|Tata|truck|N180||Tata-LPT 1515/1312/1613/1615/2515
Ashok Leyland trucks|Ashok Leyland|truck|N180||Ashok Leyland Trucks
Eicher 20.16|Eicher|truck|N180||Eicher-20.16
Generator & DG set|Generator|equipment|N180||Generators, DG Sets
Forklift|Forklift|equipment|N180||Fork Lifters
Excavator & earth mover|Earth mover|equipment|N180||Earth Movers
Crane|Crane|equipment|N180||Cranes
Dumper|Dumper|equipment|N180||Dumpers
Ashok Leyland bus|Ashok Leyland|bus|N180||Ashok Leyland Passenger 12 MT Retarder Bus
# ---------- DIN45 ----------
Fiat Uno|Fiat|car|DIN45|P|Fiat-Uno (P)
Peugeot 309|Peugeot|car|DIN45|P|Peugeot 309 (P)
Fiat Siena|Fiat|car|DIN45||Fiat Siena
Fiat Palio Stile|Fiat|car|DIN45||Palio Stile
Fiat Petra|Fiat|car|DIN45||Petra
Fiat Linea|Fiat|car|DIN45|P|Linea (P)
Ford Escort|Ford|car|DIN45|P|Escort (P)
Ford Mondeo|Ford|car|DIN45|P|Mondeo (P)
Ford Fiesta|Ford|car|DIN45|P/D|Ford Fiesta (P/D)
Ford Ikon|Ford|car|DIN45|P/D|Ikon(P/D)
Ford Fusion|Ford|car|DIN45||Fusion
Ford Endeavour|Ford|car|DIN45|P|Endeavour (P)
Ford Escort|Ford|car|DIN45|D|Ford Escort (D)
Chevrolet U-VA|Chevrolet|car|DIN45||U-va
Hyundai Accent|Hyundai|car|DIN45|P|Accent (P)
# ---------- DIN55 ----------
Daewoo Nexia|Daewoo|car|DIN55||Nexia
Daewoo Cielo|Daewoo|car|DIN55||Cielo-PS
Opel Astra|Opel|car|DIN55|P|Opel Astra (P)
Opel Corsa|Opel|car|DIN55||Corsa, Corsa Sail, Swing
Peugeot 309|Peugeot|car|DIN55|D|Peugeot 309 (D)
Honda Accord|Honda|car|DIN55||Honda Accord
Hyundai Accent|Hyundai|car|DIN55||Hyundai Accent
Hyundai Accent Viva|Hyundai|car|DIN55||Viva
Opel Vectra|Opel|car|DIN55||Opel Vectra
Skoda Octavia|Skoda|car|DIN55||Skoda Octavia
Chevrolet U-VA|Chevrolet|car|DIN55|P|Aveo U-VA (P)
Chevrolet Beat|Chevrolet|car|DIN55|P|Beat (P)
Fiat Uno|Fiat|car|DIN55|D|Fiat Uno (D)
Fiat Petra|Fiat|car|DIN55|D|Petra (D)
Fiat Linea|Fiat|car|DIN55|D|Linea (D)
Fiat Palio|Fiat|car|DIN55|P|Palio (P), Palio (NV) (P)
Fiat Palio Adventure|Fiat|car|DIN55|P|Adventure Sport (P)
Piaggio Ape|Piaggio|three-wheeler|DIN55|D|Piaggio Apr 801 (D)
Skoda Fabia|Skoda|car|DIN55||Skoda Fabia
Ford EcoSport|Ford|car|DIN55||Ecosport
# ---------- DIN60 ----------
Fiat Uno|Fiat|car|DIN60|D|Fiat- Uno (D)
Fiat Palio|Fiat|car|DIN60|P/D|Palio (P/D)
Fiat Siena|Fiat|car|DIN60|D|Siena (D)
Fiat Petra|Fiat|car|DIN60|D|Petra (D)
Opel Vectra|Opel|car|DIN60|P|Chevrolet Opel- Vectra (P)
Volkswagen Jetta|Volkswagen|car|DIN60|D|Hyundai Jetta (D)
Hyundai Accent|Hyundai|car|DIN60|D|Accent (D)
Skoda Octavia|Skoda|car|DIN60|P|Skoda-Octavia (P)
Skoda Rapid|Skoda|car|DIN60|D|Rapid (D)
Volkswagen Polo|Volkswagen|car|DIN60|D|Volkswagen Polo Vento (D)
Volkswagen Vento|Volkswagen|car|DIN60|D|Volkswagen Polo Vento (D)
Nissan Sunny|Nissan|car|DIN60|D|Nissan Sunny (D)
Renault Duster|Renault|car|DIN60|D|Renault Duster (D)
Renault Pulse|Renault|car|DIN60|D|Pulse (D)
Renault Scala|Renault|car|DIN60|D|Scala (D)
# ---------- DIN65 ----------
Maruti Swift|Maruti Suzuki|car|DIN65||Swift
Maruti Swift Dzire|Maruti Suzuki|car|DIN65|D|Swift Dezire (D)
Maruti Ertiga|Maruti Suzuki|car|DIN65|D|Ertiga (D)
Maruti Ritz|Maruti Suzuki|car|DIN65|D|Ritz (D)
# ---------- DIN74 ----------
Chevrolet Aveo|Chevrolet|car|DIN74|P|Aveo (P)
Mercedes-Benz E-Class|Mercedes-Benz|car|DIN74||Mercedes-Benz E220
Ford Escort|Ford|car|DIN74|D|Ford Escort D1.8
Hyundai Accent|Hyundai|car|DIN74|D|Accent (D)
Ford Ikon|Ford|car|DIN74|D|Ikon 1.3/1.6/1.8 (D)
Skoda Octavia|Skoda|car|DIN74|D|Skoda-Octavia Elegance 1.9 TDI
Skoda Octavia|Skoda|car|DIN74|P|Elegance 2.0 (P)
Skoda Fabia|Skoda|car|DIN74|P/D|Fabia(P/D)
Skoda Rapid|Skoda|car|DIN74|D|Skoda Rapid New (D)
Skoda Superb|Skoda|car|DIN74|P/D|Super B (P/D)
Skoda Yeti|Skoda|car|DIN74|D|New Yeti (D)
Opel Astra|Opel|car|DIN74|D|Opel Astra (D)
Opel Vectra|Opel|car|DIN74|D|Vectra (D)
Hyundai Elantra|Hyundai|car|DIN74|D|Hyundai Elantra (D)
Audi A6|Audi|car|DIN74|D|Audi A6,Q7 (D)
Audi Q7|Audi|car|DIN74|D|Audi A6,Q7 (D)
Volkswagen Passat|Volkswagen|car|DIN74|P/D|Passat (P/D)
# ---------- DIN88 ----------
Audi A4|Audi|car|DIN88||Audi-A4
Audi A8|Audi|car|DIN88||A8
BMW 3 Series|BMW|car|DIN88||BMW-300 Series
BMW Z4|BMW|car|DIN88||Z4
BMW M3|BMW|car|DIN88||M3
BMW M6|BMW|car|DIN88||M6
BMW X5|BMW|car|DIN88||X5
Mercedes-Benz E-Class|Mercedes-Benz|car|DIN88||Merc-Benz E-Class
Mercedes-Benz S-Class|Mercedes-Benz|car|DIN88||S-Class
Mercedes-Benz C-Class|Mercedes-Benz|car|DIN88||C180, C 220, C280
Volkswagen Touareg|Volkswagen|car|DIN88||Volkswagen- Touareg
Volkswagen Phaeton|Volkswagen|car|DIN88||Phaeton
Volkswagen Multivan|Volkswagen|car|DIN88||Multivan
"""

FUEL = {'P': 'Petrol', 'D': 'Diesel', 'CNG': 'CNG', 'P/D': 'Petrol & diesel', 'AC': 'AC model', 'AT': 'Automatic',
        'D/LPG': 'Diesel & LPG', 'P/LPG': 'Petrol & LPG', '': ''}
slug = lambda s: re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', s.lower().replace('&', 'and'))).strip('-')

root = pathlib.Path(__file__).resolve().parent.parent
models = {json.load(open(f))['model'] for f in (root / 'content/products').glob('*.json')}
vs = {}
for line in ROWS.strip().splitlines():
    if not line.strip() or line.startswith('#'): continue
    name, brand, typ, model, fuel, raw = [x.strip() for x in line.split('|')]
    assert model in models, model
    assert typ in ('car', 'tractor', 'truck', 'bus', 'three-wheeler', 'equipment'), typ
    v = vs.setdefault(name, {'slug': slug(name), 'name': name, 'brand': brand, 'type': typ, 'fits': []})
    if not any(f['model'] == model and f['fuel'] == FUEL[fuel] for f in v['fits']):
        v['fits'].append({'model': model, 'fuel': FUEL[fuel], 'as': raw})
out = sorted(vs.values(), key=lambda v: (v['brand'], v['name']))
assert len({v['slug'] for v in out}) == len(out)
(root / 'content/vehicles.json').write_text(json.dumps({'vehicles': out}, ensure_ascii=False, indent=1) + '\n')
from collections import Counter
print(len(out), 'vehicles;', dict(Counter(v['type'] for v in out)), '; brands', len({v['brand'] for v in out}))
print('multi-model:', sum(len({f['model'] for f in v['fits']}) > 1 for v in out))
