# Hindi for the 23-11 features: vehicle pages, bulk enquiry list, spec sheet downloads. Merged by build_hi.py.
# Vehicle and brand names stay in English (as everywhere else on the site).
import json, os, re
_here = os.path.dirname(__file__)
_V = [v['name'] for v in json.load(open(os.path.join(_here, '..', 'content', 'vehicles.json')))['vehicles']]
VN = '(' + '|'.join(re.escape(n) for n in sorted(_V, key=len, reverse=True)) + ')'
TYPES = {'Cars, SUVs & vans': 'कार, SUV और वैन', 'Tractors': 'ट्रैक्टर', 'Trucks & pickups': 'ट्रक और पिकअप', 'Buses': 'बसें', '3-wheelers': 'थ्री-व्हीलर', 'Machines & gensets': 'मशीनें और जेनसेट'}
TY = '(' + '|'.join(re.escape(t) for t in TYPES) + ')'
FUELS = {'Petrol': 'पेट्रोल', 'Diesel': 'डीज़ल', 'Petrol & diesel': 'पेट्रोल और डीज़ल', 'AC model': 'AC मॉडल', 'Automatic': 'ऑटोमैटिक',
         'Diesel & LPG': 'डीज़ल और LPG', 'Petrol & LPG': 'पेट्रोल और LPG', 'Fuel not stated': 'फ़्यूल नहीं लिखा'}
FU = '(' + '|'.join(re.escape(f) for f in sorted(FUELS, key=len, reverse=True)) + ')'
S = {
 **TYPES, **FUELS,
 # lower-case words used inside patterns
 'car': 'कार', 'tractor': 'ट्रैक्टर', 'truck': 'ट्रक', 'bus': 'बस', '3-wheeler': 'थ्री-व्हीलर', 'machine': 'मशीन', 'vehicle': 'गाड़ी',
 'models': 'मॉडल', 'tractors': 'ट्रैक्टर', 'trucks & pickups': 'ट्रक और पिकअप', 'buses': 'बसें', '3-wheelers': 'थ्री-व्हीलर',
 # nav / footer
 'Find by vehicle': 'गाड़ी से खोजें', 'Cars, tractors, trucks, buses': 'कार, ट्रैक्टर, ट्रक, बसें', 'Bulk enquiry list': 'थोक पूछताछ सूची',
 'Quote for many batteries': 'कई बैटरियों का कोटेशन', 'Spec sheets & downloads': 'स्पेक शीट और डाउनलोड', 'PDF for every model': 'हर मॉडल की PDF',
 'Spec sheets (PDF)': 'स्पेक शीट (PDF)', 'Spec sheet (PDF)': 'स्पेक शीट (PDF)', 'Catalogue (PDF)': 'कैटलॉग (PDF)',
 'Battery pages for these vehicles': 'इन गाड़ियों के बैटरी पेज', 'Full catalogue list': 'कैटलॉग की पूरी सूची',
 # vehicle page
 'Another vehicle': 'दूसरी गाड़ी', 'Capacity': 'क्षमता', 'The right fit': 'सही बैटरी', 'Add to list': 'सूची में जोड़ें', 'Size (L×W×H)': 'साइज़ (L×W×H)',
 'Why more than one battery?': 'एक से ज़्यादा बैटरी क्यों?', 'Send a photo of your old battery on WhatsApp': 'अपनी पुरानी बैटरी की फ़ोटो व्हाट्सऐप पर भेजें',
 'Side by side': 'आमने-सामने', 'Open in compare': 'तुलना में खोलें', 'Catalogue says': 'कैटलॉग में', 'Capacity (20-hour)': 'क्षमता (20 घंटे)',
 'How to be sure it fits': 'कैसे पक्का करें कि बैटरी फ़िट होगी', "Read your old battery's label.": 'अपनी पुरानी बैटरी का लेबल पढ़ें।',
 'Check the size and terminal side.': 'साइज़ और टर्मिनल की दिशा जाँचें।',
 'Length, width and height should match, and the + and − posts should be on the same side.': 'लंबाई, चौड़ाई और ऊँचाई मेल खानी चाहिए, और + और − टर्मिनल उसी तरफ़ होने चाहिए।',
 'Ask us if in doubt.': 'शक हो तो हमसे पूछें।',
 'Send a photo of your old battery on WhatsApp and we will confirm the right Kaycee model.': 'अपनी पुरानी बैटरी की फ़ोटो व्हाट्सऐप पर भेजें, हम सही Kaycee मॉडल पक्का कर देंगे।',
 'Where this list comes from': 'यह सूची कहाँ से है',
 '(P) = petrol, (D) = diesel. Vehicle names are spelt as they are commonly written.': '(P) = पेट्रोल, (D) = डीज़ल। गाड़ियों के नाम उसी तरह लिखे हैं जैसे आम तौर पर लिखे जाते हैं।',
 'Other vehicles that use the same batteries': 'इन्हीं बैटरियों वाली दूसरी गाड़ियाँ', 'See every vehicle': 'सभी गाड़ियाँ देखें',
 # home banner
 'Type your car, tractor, truck or bus and see the Kaycee battery that fits, straight from our catalogue.': 'अपनी कार, ट्रैक्टर, ट्रक या बस का नाम लिखें और सीधे हमारे कैटलॉग से फ़िट होने वाली Kaycee बैटरी देखें।',
 'Your vehicle': 'आपकी गाड़ी', 'Popular:': 'लोकप्रिय:',
 # vehicles index
 'Find the battery for your vehicle': 'अपनी गाड़ी की बैटरी खोजें', 'By vehicle': 'गाड़ी के हिसाब से', 'Vehicles': 'गाड़ियाँ', 'Type your vehicle': 'अपनी गाड़ी लिखें',
 'All': 'सभी', '1 vehicle': '1 गाड़ी', 'No vehicle by that name in our list yet.': 'इस नाम की गाड़ी अभी हमारी सूची में नहीं है।',
 'and we will tell you the right battery.': 'हम आपको सही बैटरी बता देंगे।',
 'The list comes from the vehicle names in the Kaycee battery catalogue. Your vehicle not here? Batteries go by size, so': 'यह सूची Kaycee बैटरी कैटलॉग में लिखी गाड़ियों से बनी है। आपकी गाड़ी यहाँ नहीं है? बैटरी साइज़ से चुनी जाती है, इसलिए',
 'use the battery finder': 'बैटरी फ़ाइंडर इस्तेमाल करें', 'ask us on WhatsApp': 'हमसे व्हाट्सऐप पर पूछें', 'or': 'या',
 # enquiry
 'Enquiry list': 'पूछताछ सूची', 'View list': 'सूची देखें', 'Bulk enquiry': 'थोक पूछताछ', 'Get a quote': 'कोटेशन पाएँ',
 'For dealers, shops, institutions and fleets. Set how many of each battery you need, then send the whole list to Kaycee in one WhatsApp message.': 'डीलर, दुकानों, संस्थाओं और फ़्लीट के लिए। हर बैटरी की ज़रूरी संख्या लिखें, फिर पूरी सूची एक ही व्हाट्सऐप मैसेज में Kaycee को भेजें।',
 'Your list': 'आपकी सूची', 'Nothing added yet. Use + next to a battery.': 'अभी कुछ नहीं जोड़ा। बैटरी के आगे + दबाएँ।',
 'Your name': 'आपका नाम', 'City / town': 'शहर / कस्बा', 'Shop, company or office': 'दुकान, कंपनी या ऑफ़िस', '(optional)': '(ज़रूरी नहीं)',
 'I am buying for': 'ख़रीद किसके लिए', 'Choose one (optional)': 'एक चुनें (ज़रूरी नहीं)', 'My shop (dealer / retailer)': 'मेरी दुकान (डीलर / रिटेलर)',
 'An institution or company': 'कोई संस्था या कंपनी', 'A transport fleet': 'ट्रांसपोर्ट फ़्लीट', 'My own use': 'अपने इस्तेमाल के लिए',
 'Anything else?': 'और कुछ?', 'Send list on WhatsApp': 'सूची व्हाट्सऐप पर भेजें', 'Email instead': 'ईमेल से भेजें', 'Copy list': 'सूची कॉपी करें',
 'Copied': 'कॉपी हो गई', 'Could not copy': 'कॉपी नहीं हो पाई', 'Clear the list': 'सूची ख़ाली करें', 'Review & send': 'देखें और भेजें',
 'Nothing is sent until you press Send. Your list stays on this phone or computer.': 'जब तक आप भेजें नहीं दबाते, कुछ नहीं जाता। आपकी सूची इसी फ़ोन या कंप्यूटर पर रहती है।',
 # downloads
 'For purchase officers, tenders and dealers: a one-page spec sheet for every Kaycee model, the full catalogue and our quality certificates.': 'परचेज़ ऑफ़िसर, टेंडर और डीलरों के लिए: हर Kaycee मॉडल की एक पेज की स्पेक शीट, पूरा कैटलॉग और हमारे क्वालिटी सर्टिफ़िकेट।',
 'Downloads': 'डाउनलोड', 'PDF files': 'PDF फ़ाइलें', 'Kaycee catalogue': 'Kaycee कैटलॉग', 'Quality certificates': 'क्वालिटी सर्टिफ़िकेट',
 'One page each': 'हर मॉडल एक पेज', 'Spec sheet for each model': 'हर मॉडल की स्पेक शीट',
 'Spec sheets are made from the Kaycee catalogue (19 Aug 2026). Need a document that is not here, such as a test report for a tender?': 'स्पेक शीट Kaycee कैटलॉग (19 अगस्त 2026) से बनी हैं। कोई दस्तावेज़ चाहिए जो यहाँ नहीं है, जैसे टेंडर के लिए टेस्ट रिपोर्ट?',
}
P = [
 [rf'^{VN} battery$', '{1} बैटरी'],
 [rf'^Kaycee batteries for the {VN}$', '{1} के लिए Kaycee बैटरियाँ'],
 [rf'^The Kaycee catalogue lists (\d+) batteries for the {VN}\. Different engines and years take different sizes, so pick by fuel, or match the size printed on your old battery\.$',
  'Kaycee कैटलॉग में {2} के लिए {1} बैटरियाँ दी गई हैं। अलग इंजन और साल में अलग साइज़ लगता है, इसलिए फ़्यूल के हिसाब से चुनें, या अपनी पुरानी बैटरी पर छपे साइज़ से मिलाएँ।'],
 [rf'^The Kaycee catalogue lists the Kaycee (\S+) \((\d+) Ah\) for the {VN}\.$', 'Kaycee कैटलॉग में {3} के लिए Kaycee {1} ({2} Ah) दी गई है।'],
 [r'^Ask the price for my (car|tractor|truck|bus|3-wheeler|machine)$', '{1} के लिए दाम पूछें'],
 [r'^(\d+) options$', '{1} विकल्प'],
 [rf'^{TY} · (.+)$', '{1} · {2}'],
 [rf'^{FU}, {FU}$', '{1}, {2}'],
 [r'^The same (car|tractor|truck|bus|3-wheeler|machine) has been sold with different engines and in different years, and these take different battery sizes\. Look at the label on your old battery: most Kaycee (car|vehicle) batteries are named by their standard size \(like (\S+) or (\S+)\), so pick the one that matches\. Still not sure\?$',
  'एक ही {1} के अलग इंजन और अलग साल के मॉडलों में अलग साइज़ की बैटरी लगती है। अपनी पुरानी बैटरी का लेबल देखें: ज़्यादातर Kaycee बैटरियों के नाम उनके स्टैंडर्ड साइज़ पर हैं (जैसे {3} या {4}), इसलिए जो मेल खाए वही चुनें। अब भी पक्का नहीं?'],
 [r'^Look for a size code like (\S+)\.$', '{1} जैसा साइज़ कोड देखें।'],
 [r'^From the Kaycee battery catalogue \(August 2026\)\. The catalogue lists this (car|tractor|truck|bus|3-wheeler|machine) as:$', 'Kaycee बैटरी कैटलॉग (अगस्त 2026) से। कैटलॉग में इसका नाम ऐसे लिखा है:'],
 [r'^\(catalogue page (\d+)\): “(.+)”$', '(कैटलॉग पेज {1}): “{2}”'],
 [r'^More (.+) (models|tractors|trucks & pickups|buses|3-wheelers)$', '{1} के और {2}'],
 [r'^Other vehicles that use the Kaycee (\S+)$', 'Kaycee {1} वाली दूसरी गाड़ियाँ'],
 [r'^(\d+) vehicles from the Kaycee catalogue\. Type a name or pick a type, then open your vehicle to see the battery that fits\.$',
  'Kaycee कैटलॉग से {1} गाड़ियाँ। नाम लिखें या टाइप चुनें, फिर अपनी गाड़ी खोलकर फ़िट होने वाली बैटरी देखें।'],
 [r'^(\d+) vehicles$', '{1} गाड़ियाँ'],
 [r'^(\d+) vehicles · (\d+) brands$', '{1} गाड़ियाँ · {2} ब्रांड'],
 [r'^See all (\d+) vehicles$', 'सभी {1} गाड़ियाँ देखें'],
 [r'^In list \((\d+)\)$', 'सूची में ({1})'],
 [r'^Kaycee (\S+) added to your enquiry list\.$', 'Kaycee {1} आपकी पूछताछ सूची में जुड़ गई।'],
 [r'^(\d+) models?, (\d+) batter(?:y|ies)$', '{1} मॉडल, {2} बैटरी'],
 [r'^All (\d+) spec sheets in one PDF$', 'सभी {1} स्पेक शीट एक PDF में'],
 [r'^Cover \+ one page per model · (.+)$', 'कवर + हर मॉडल का एक पेज · {1}'],
 [r'^Full product catalogue · (.+)$', 'पूरा प्रोडक्ट कैटलॉग · {1}'],
 [r'^(Quality management system|Environmental management system|Zero Defect Zero Effect, Ministry of MSME) · (.+)$', '{1} · {2}'],
]
PH = {'Type your vehicle, e.g. Swift, Swaraj, Eicher': 'अपनी गाड़ी लिखें, जैसे Swift, Swaraj, Eicher'}
