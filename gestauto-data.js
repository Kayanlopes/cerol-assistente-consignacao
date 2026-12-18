window.GESTAUTO_DATA = {
  veiculos: {
    AUDI: { premium: ["A1","A3","A4","A5","Q3"], luxo: ["A6","A7","A8","S3","S4","S5","S6","SQ5","TT","R8","RS3","RS4","RS5","RS6","RS Q8","ALLROAD","Q5","Q7"] },
    BMW: { premium: ["X1","X2","116I","118I","120I","218I","220I","318I","320I","330I","328I","316I","125I","335I"], luxo: ["X3","X4","X5","X6","X7","Z4","428I","530","535","528I"] },
    BYD: { premium: ["SHARK","SONG PRO","SONG PLUS","KING","YUAN PRO"] },
    CHEVROLET: { nacional: ["AGILE","CRUZE","MONTANA","PRISMA","S10","TRACKER","ONIX","COBALT","SPIN","CLASSIC","JOY","CELTA"], premium: ["GRAND BLAZER","BLAZER","TRAILBLAZER","TRAIL BLAZER","EQUINOX"], luxo: ["CAMARO","CORVETTE"] },
    CHERY: { nacional: ["NEW QQ","QQ"], premium: ["ARRIZO","TIGGO","TIGGO 2","ARRIZO 5","TIGGO 5X","TIGGO 7","ARRIZO 6","TIGGO 8"] },
    CITROEN: { nacional: ["AIRCROSS","C3","C4 CACTUS","C3 PICASSO","BASALT"], premium: ["C4 LOUNGE","C5","DS3","DS4","DS5"] },
    DODGE: { especial: ["JOURNEY"], luxo: ["CHALLENGER","CHARGER","RAM 2500","RAM 1500"] },
    FIAT: { nacional: ["BRAVO","IDEA","LINEA","PULSE","CRONOS","PALIO","PUNTO","SIENA","STRADA","UNO","DOBLO","PASSEIO","MOBI","TORO","ARGO","FASTBACK","FIORINO"], premium: ["500","FREEMONT","TITANO"] },
    FORD: { especial: ["ECOSPORT","FIESTA","FOCUS","KA","RANGER","EDGE","FUSION","BRONCO","TERRITORY","MAVERICK","F-150","F150"], luxo: ["MUSTANG"] },
    GWM: { premium: ["HAVAL H6","H6","TANK 300","POER","WEY"] },
    HONDA: { nacional: ["FIT","CITY","CIVIC","WR-V","WRV","CR-V","CRV","HR-V","HRV","ZR-V","ZRV"], premium: ["ACCORD"] },
    HYUNDAI: { nacional: ["I30","IX35","TUCSON","HB20","HB20S","CRETA"], premium: ["ELANTRA","KONA","SANTA FE"], luxo: ["PALISADE"] },
    JAC: { nacional: ["J3"], premium: ["J2","J5","J6","T50","T40","T6","T8"] },
    JAGUAR: { luxo: ["E-PACE","F-PACE","F-TYPE","XE","XF","XFR","XJ"] },
    JEEP: { premium: ["COMMANDER","COMPASS","RENEGADE"], luxo: ["CHEROKEE","GRAND CHEROKEE","WRANGLER"] },
    KIA: { nacional: ["CERATO","PICANTO","SOUL","SPORTAGE","STONIC MHEV"], premium: ["RIO","SORENTO","STONIC","OPTIMA","CADENZA","NEW SOUL","NIRO HEV"], luxo: ["CARNIVAL","STINGER"] },
    "LAND ROVER": { luxo: ["VELAR","RANGE ROVER SPORT","DISCOVERY 4","FREELANDER","VOGUE","EVOQUE","DISCOVERY","DISCOVERY SPORT","DEFENDER"] },
    LEXUS: { luxo: ["ES 300H","ES 350","NX 200T","NX 300H","NX 350H","NX 350H F-SPORT","UX 250H","RX 450","RX 350 F-SPORT","LS"] },
    "MERCEDES BENZ": { premium: ["A200","A250","B200","C180","C200","C250","C300","CLA200","CLA250","CLASSE A","GLA200","GLA250"], luxo: ["C43","E220","E250","E350","ML320","ML350","ML500","S350","SLC300","SLK250","SLK300","C350","CLS400","GLB200","GLC220D","GLC63","GLC250","GLE350","GLE400","GLE400D","GLK220","GLS500"] },
    MINI: { premium: ["COOPER","COUNTRYMAN"], luxo: ["JOHN COOPER","PACEMAN"] },
    MITSUBISHI: { nacional: ["ASX","LANCER"], premium: ["OUTLANDER","L200","PAJERO","ECLIPSE CROSS","TRITON"] },
    NISSAN: { nacional: ["SENTRA","VERSA","MARCH","GRAND LIVINA","KICKS","LIVINA"], especial: ["FRONTIER"], premium: ["ALTIMA"] },
    PEUGEOT: { nacional: ["207","208","308","2008"], premium: ["408","508","3008","5008"] },
    PORSCHE: { luxo: ["MACAN","911","718","PANAMERA","CAYENNE","TAYCAN"] },
    RAM: { premium: ["RAMPAGE"], luxo: ["3500"] },
    RENAULT: { nacional: ["CAPTUR","CLIO","DUSTER","DUSTER OROCH","FLUENCE","KWID","LOGAN","SANDERO","KARDIAN"] },
    SMART: { premium: ["FORTWO"] },
    SUBARU: { premium: ["XV"], luxo: ["FORESTER","LEGACY","IMPREZA","OUTBACK"] },
    SUZUKI: { nacional: ["JIMNY","SWIFT","SX4"], premium: ["GRAND VITARA","S-CROSS","VITARA"] },
    TOYOTA: { nacional: ["COROLLA","HILUX","HILUX SW4","SW4","RAV4","YARIS","ETIOS","COROLLA CROSS"], premium: ["CAMRY","PRIUS"] },
    VOLKSWAGEN: { nacional: ["CROSSFOX","FOX","GOL","GOLF","T-CROSS","T CROSS","JETTA","POLO","SAVEIRO","SPACEFOX","VIRTUS","VOYAGE","UP","NIVUS","TERA"], especial: ["AMAROK"], premium: ["FUSCA","PASSAT","PASSAT VARIANT","TIGUAN","TAOS"] },
    VOLVO: { premium: ["S60","S90"], luxo: ["XC60","XC90","V60","XC40"] }
  },
  precos: {
    1: {
      cambio: { nacional: [650,999,12000], premiumDiesel: [1250,1599,17000], luxo: [2000,2199,25000] },
      futura: { nacional: [850,1299,12000], premiumDiesel: [1450,1899,17000], luxo: [2200,2599,25000] },
      excellence: { nacional: [1250,1799,12000], premiumDiesel: [1850,2399,17000], luxo: [2400,2799,25000] }
    },
    2: {
      cambio: { nacional: [1050,1599,12000], premiumDiesel: [1650,2099,18000], luxo: [2400,2799,25000] },
      futura: { nacional: [1250,1799,12000], premiumDiesel: [1850,2399,18000], luxo: [2600,3099,25000] },
      excellence: { nacional: [1650,2299,12000], premiumDiesel: [2250,2899,18000], luxo: [2800,3399,25000] }
    }
  },
  eletricos: {
    1: { "Electric X": 1380, "Electric Plus": 1780, lmr: 20000 },
    2: { "Electric X": 1999, "Electric Plus": 2599, lmr: 20000 }
  },
  acrescimos: { assistencia24h: 199, hibrido: 700, cambioAutomatico: 200 }
};
