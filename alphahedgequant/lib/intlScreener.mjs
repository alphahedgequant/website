// International screeners: 22 markets (every entry in SCREENER_MARKETS), 40 to 60 large companies each,
// from Yahoo daily bars (1 year).
// Everything except name/sector/industry is computed here from the price history; fields Yahoo's chart
// endpoint does not carry (market cap, P/E, ...) stay null rather than being estimated.

export const SCREENER_MARKETS = {
  JP: { name: "Japan", label: "Japan · Tokyo (TSE)", country: "Japan", currency: "¥",
    indices: [["^N225", "NIKKEI 225"]],
    priceBuckets: ["Any", "Under ¥1,000", "¥1,000 to ¥5,000", "¥5,000 to ¥20,000", "Over ¥20,000"],
    symbols: ["7203.T", "6758.T", "8306.T", "6861.T", "9984.T", "9983.T", "6098.T", "8035.T", "4063.T", "9432.T", "8316.T", "7974.T",
      "6501.T", "8058.T", "8001.T", "4568.T", "6367.T", "7267.T", "9433.T", "4502.T", "8766.T", "6902.T", "7741.T", "6981.T", "6954.T",
      "4519.T", "8031.T", "6594.T", "6273.T", "4661.T", "8411.T", "7011.T", "6702.T", "6503.T", "2914.T", "3382.T", "4901.T", "6146.T",
      "6857.T", "7751.T", "5108.T", "8053.T", "8002.T", "9434.T", "4543.T", "6723.T", "7269.T", "5401.T", "9020.T", "8801.T", "8591.T",
      "4452.T", "6178.T", "8725.T", "4503.T", "6326.T", "1925.T", "6752.T", "7733.T", "6301.T"] },
  HK: { name: "Hong Kong", label: "Hong Kong · HKEX", country: "Hong Kong", currency: "HK$",
    indices: [["^HSI", "HANG SENG"], ["^HSCE", "HSCEI"]],
    priceBuckets: ["Any", "Under HK$10", "HK$10 to HK$50", "HK$50 to HK$200", "Over HK$200"],
    symbols: ["0700.HK", "9988.HK", "0005.HK", "1299.HK", "3690.HK", "0939.HK", "1398.HK", "3988.HK", "0941.HK", "2318.HK", "1810.HK",
      "9618.HK", "9999.HK", "1211.HK", "0388.HK", "0883.HK", "0857.HK", "0386.HK", "2628.HK", "0016.HK", "0001.HK", "0002.HK", "0003.HK",
      "0006.HK", "0012.HK", "0027.HK", "1928.HK", "0066.HK", "0823.HK", "1113.HK", "2388.HK", "0688.HK", "1109.HK", "2020.HK", "2331.HK",
      "0291.HK", "1088.HK", "0267.HK", "2319.HK", "0175.HK", "9633.HK", "9961.HK", "9888.HK", "1024.HK", "2269.HK", "0669.HK", "0981.HK",
      "2382.HK", "0762.HK", "0728.HK", "1093.HK", "2899.HK", "1378.HK", "9868.HK", "2015.HK", "0241.HK", "1876.HK", "0868.HK", "0101.HK"] },
  CN: { name: "China", label: "China · Shanghai / Shenzhen (A-shares)", country: "China", currency: "CN¥",
    indices: [["000001.SS", "SSE COMPOSITE"], ["000300.SS", "CSI 300"], ["399001.SZ", "SZSE COMPONENT"]],
    priceBuckets: ["Any", "Under ¥10", "¥10 to ¥50", "¥50 to ¥200", "Over ¥200"],
    symbols: ["600519.SS", "300750.SZ", "601318.SS", "600036.SS", "000858.SZ", "601398.SS", "601288.SS", "601939.SS", "601988.SS",
      "600900.SS", "601857.SS", "600028.SS", "601088.SS", "600276.SS", "000333.SZ", "000651.SZ", "002594.SZ", "601012.SS", "600030.SS",
      "601166.SS", "600887.SS", "300059.SZ", "002415.SZ", "601899.SS", "600309.SS", "000568.SZ", "600809.SS", "002475.SZ", "300760.SZ",
      "600031.SS", "601328.SS", "600000.SS", "601601.SS", "601628.SS", "000001.SZ", "600104.SS", "601668.SS", "601390.SS", "600585.SS",
      "002714.SZ", "300124.SZ", "688981.SS", "603259.SS", "600050.SS", "601728.SS", "600941.SS", "002352.SZ", "300274.SZ", "600438.SS",
      "601138.SS", "000725.SZ", "600690.SS", "601919.SS", "688111.SS", "300015.SZ"] },
  UK: { name: "United Kingdom", label: "UK · London (LSE)", country: "UK", currency: "p",
    indices: [["^FTSE", "FTSE 100"], ["^FTMC", "FTSE 250"]],
    priceBuckets: ["Any", "Under 100p", "100p to 500p", "500p to 2,000p", "Over 2,000p"],
    symbols: ["AZN.L", "SHEL.L", "HSBA.L", "ULVR.L", "BP.L", "RIO.L", "GSK.L", "REL.L", "DGE.L", "BATS.L", "LSEG.L", "GLEN.L", "NG.L",
      "AAL.L", "LLOY.L", "BARC.L", "RR.L", "CPG.L", "BA.L", "HLN.L", "PRU.L", "VOD.L", "TSCO.L", "NWG.L", "EXPN.L", "SSE.L", "III.L",
      "IMB.L", "STAN.L", "LGEN.L", "AV.L", "BT-A.L", "SGE.L", "RKT.L", "ANTO.L", "IHG.L", "WPP.L", "BNZL.L", "HLMA.L", "SMIN.L", "ABF.L",
      "AUTO.L", "SN.L", "KGF.L", "SBRY.L", "MKS.L", "NXT.L", "PSON.L", "ITRK.L", "IAG.L", "CNA.L", "UU.L", "SVT.L", "LAND.L", "SGRO.L",
      "BKG.L", "FRES.L", "ADM.L", "INF.L", "WEIR.L"] },
  DE: { name: "Germany", label: "Germany · Xetra (Frankfurt)", country: "Germany", currency: "€",
    indices: [["^GDAXI", "DAX"], ["^MDAXI", "MDAX"]],
    priceBuckets: ["Any", "Under €20", "€20 to €100", "€100 to €500", "Over €500"],
    symbols: ["SAP.DE", "SIE.DE", "ALV.DE", "DTE.DE", "MUV2.DE", "AIR.DE", "MBG.DE", "BMW.DE", "VOW3.DE", "BAS.DE", "IFX.DE", "DBK.DE", "ENR.DE", "ADS.DE", "DB1.DE", "RWE.DE", "EOAN.DE", "DHL.DE", "BAYN.DE", "HEN3.DE", "MRK.DE", "VNA.DE", "BEI.DE", "CBK.DE", "HNR1.DE", "RHM.DE", "MTX.DE", "SY1.DE", "P911.DE", "PAH3.DE", "DTG.DE", "CON.DE", "FRE.DE", "FME.DE", "HEI.DE", "SHL.DE", "QIA.DE", "ZAL.DE", "PUM.DE", "BNR.DE"] },
  FR: { name: "France", label: "France · Euronext Paris", country: "France", currency: "€",
    indices: [["^FCHI", "CAC 40"]],
    priceBuckets: ["Any", "Under €20", "€20 to €100", "€100 to €500", "Over €500"],
    symbols: ["MC.PA", "OR.PA", "RMS.PA", "TTE.PA", "SAN.PA", "AIR.PA", "SU.PA", "AI.PA", "BNP.PA", "EL.PA", "SAF.PA", "CS.PA", "DG.PA", "KER.PA", "RI.PA", "BN.PA", "ACA.PA", "GLE.PA", "CAP.PA", "ENGI.PA", "ORA.PA", "SGO.PA", "VIE.PA", "HO.PA", "LR.PA", "DSY.PA", "STLAP.PA", "ML.PA", "PUB.PA", "EN.PA", "ERF.PA", "AC.PA", "RNO.PA", "BVI.PA", "URW.PA", "ALO.PA", "STMPA.PA", "TEP.PA", "SW.PA", "VIV.PA"] },
  CA: { name: "Canada", label: "Canada · Toronto (TSX)", country: "Canada", currency: "C$",
    indices: [["^GSPTSE", "S&P/TSX COMPOSITE"]],
    priceBuckets: ["Any", "Under C$10", "C$10 to C$50", "C$50 to C$200", "Over C$200"],
    symbols: ["RY.TO", "TD.TO", "SHOP.TO", "ENB.TO", "CNR.TO", "CP.TO", "BMO.TO", "BNS.TO", "CNQ.TO", "BN.TO", "TRI.TO", "CM.TO", "SU.TO", "ATD.TO", "MFC.TO", "TRP.TO", "CSU.TO", "WCN.TO", "NTR.TO", "L.TO", "SLF.TO", "IFC.TO", "FFH.TO", "CVE.TO", "ABX.TO", "AEM.TO", "WPM.TO", "FNV.TO", "BCE.TO", "T.TO", "QSR.TO", "GIB-A.TO", "DOL.TO", "MG.TO", "POW.TO", "NA.TO", "TECK-B.TO", "CCO.TO", "FTS.TO", "EMA.TO"] },
  AU: { name: "Australia", label: "Australia · ASX", country: "Australia", currency: "A$",
    indices: [["^AXJO", "S&P/ASX 200"], ["^AORD", "ALL ORDINARIES"]],
    priceBuckets: ["Any", "Under A$5", "A$5 to A$20", "A$20 to A$100", "Over A$100"],
    symbols: ["BHP.AX", "CBA.AX", "CSL.AX", "NAB.AX", "WBC.AX", "ANZ.AX", "MQG.AX", "WES.AX", "WDS.AX", "FMG.AX", "GMG.AX", "TLS.AX", "RIO.AX", "WOW.AX", "TCL.AX", "ALL.AX", "STO.AX", "QBE.AX", "COL.AX", "SUN.AX", "REA.AX", "XRO.AX", "WTC.AX", "RMD.AX", "JHX.AX", "NST.AX", "S32.AX", "ORG.AX", "SHL.AX", "AMC.AX", "BXB.AX", "IAG.AX", "CPU.AX", "MIN.AX", "PLS.AX", "ASX.AX", "SCG.AX", "TLC.AX", "EVN.AX", "APA.AX"] },
  KR: { name: "South Korea", label: "South Korea · KOSPI (KRX)", country: "South Korea", currency: "₩",
    indices: [["^KS11", "KOSPI"], ["^KQ11", "KOSDAQ"]],
    priceBuckets: ["Any", "Under ₩10,000", "₩10,000 to ₩100,000", "₩100,000 to ₩500,000", "Over ₩500,000"],
    symbols: ["005930.KS", "000660.KS", "373220.KS", "207940.KS", "005380.KS", "000270.KS", "068270.KS", "005490.KS", "035420.KS", "051910.KS", "006400.KS", "105560.KS", "055550.KS", "012330.KS", "035720.KS", "028260.KS", "066570.KS", "003670.KS", "032830.KS", "086790.KS", "015760.KS", "017670.KS", "034730.KS", "096770.KS", "018260.KS", "009150.KS", "033780.KS", "011200.KS", "010130.KS", "003550.KS", "012450.KS", "329180.KS", "009540.KS", "042660.KS", "316140.KS", "000810.KS", "010950.KS", "030200.KS", "024110.KS", "259960.KS"] },
  TW: { name: "Taiwan", label: "Taiwan · TWSE", country: "Taiwan", currency: "NT$",
    indices: [["^TWII", "TAIEX"]],
    priceBuckets: ["Any", "Under NT$50", "NT$50 to NT$200", "NT$200 to NT$1,000", "Over NT$1,000"],
    symbols: ["2330.TW", "2317.TW", "2454.TW", "2308.TW", "2382.TW", "2881.TW", "2882.TW", "2412.TW", "2891.TW", "3711.TW", "2303.TW", "2886.TW", "1216.TW", "2884.TW", "2002.TW", "1301.TW", "1303.TW", "2885.TW", "3008.TW", "2357.TW", "2892.TW", "2880.TW", "5880.TW", "2345.TW", "3231.TW", "2379.TW", "3034.TW", "2395.TW", "6669.TW", "3045.TW", "4904.TW", "2912.TW", "2207.TW", "1326.TW", "6505.TW", "2883.TW", "2887.TW", "2603.TW", "2609.TW", "2615.TW"] },
  CH: { name: "Switzerland", label: "Switzerland · SIX Swiss Exchange", country: "Switzerland", currency: "CHF ",
    indices: [["^SSMI", "SMI"]],
    priceBuckets: ["Any", "Under CHF 50", "CHF 50 to CHF 200", "CHF 200 to CHF 1,000", "Over CHF 1,000"],
    symbols: ["NESN.SW", "ROP.SW", "NOVN.SW", "UBSG.SW", "ZURN.SW", "ABBN.SW", "CFR.SW", "SREN.SW", "HOLN.SW", "LONN.SW", "GIVN.SW", "SIKA.SW", "ALC.SW", "PGHN.SW", "SCMN.SW", "GEBN.SW", "SLHN.SW", "KNIN.SW", "LOGN.SW", "STMN.SW", "SOON.SW", "SGSN.SW", "SCHP.SW", "LISN.SW", "BAER.SW", "VACN.SW", "SDZ.SW", "AMRZ.SW", "EMSN.SW", "BARN.SW", "UHR.SW", "AVOL.SW", "SPSN.SW", "BKW.SW", "FHZN.SW", "GALE.SW", "TEMN.SW", "ADEN.SW", "VZN.SW", "ACLN.SW"] },
  NL: { name: "Netherlands", label: "Netherlands · Euronext Amsterdam", country: "Netherlands", currency: "€",
    indices: [["^AEX", "AEX"]],
    priceBuckets: ["Any", "Under €20", "€20 to €100", "€100 to €500", "Over €500"],
    symbols: ["ASML.AS", "SHELL.AS", "UNA.AS", "PRX.AS", "INGA.AS", "REN.AS", "ADYEN.AS", "HEIA.AS", "AD.AS", "WKL.AS", "PHIA.AS", "UMG.AS", "ASM.AS", "DSFIR.AS", "KPN.AS", "NN.AS", "ABN.AS", "AKZA.AS", "ASRNL.AS", "AGN.AS", "BESI.AS", "IMCD.AS", "RAND.AS", "EXO.AS", "MT.AS", "CVC.AS", "VPK.AS", "AALB.AS", "SBMO.AS", "ARCAD.AS", "BFIT.AS", "LIGHT.AS", "TWEKA.AS", "FUR.AS", "CTPNV.AS", "APAM.AS", "BAMNB.AS", "HEIJM.AS", "AMG.AS", "THEON.AS"] },
  ES: { name: "Spain", label: "Spain · Madrid (BME)", country: "Spain", currency: "€",
    indices: [["^IBEX", "IBEX 35"]],
    priceBuckets: ["Any", "Under €5", "€5 to €20", "€20 to €100", "Over €100"],
    symbols: ["ITX.MC", "IBE.MC", "SAN.MC", "BBVA.MC", "CABK.MC", "TEF.MC", "FER.MC", "AENA.MC", "AMS.MC", "REP.MC", "CLNX.MC", "ELE.MC", "NTGY.MC", "ACS.MC", "IAG.MC", "SAB.MC", "BKT.MC", "MAP.MC", "RED.MC", "ENG.MC", "MRL.MC", "COL.MC", "GRF.MC", "ANA.MC", "ANE.MC", "LOG.MC", "SCYR.MC", "ROVI.MC", "PUIG.MC", "MTS.MC", "ACX.MC", "FDR.MC", "UNI.MC", "IDR.MC", "SLR.MC", "VIS.MC", "CIE.MC", "EBRO.MC", "GEST.MC", "VID.MC"] },
  IT: { name: "Italy", label: "Italy · Borsa Italiana (Milan)", country: "Italy", currency: "€",
    indices: [["FTSEMIB.MI", "FTSE MIB"]],
    priceBuckets: ["Any", "Under €5", "€5 to €20", "€20 to €100", "Over €100"],
    symbols: ["ENEL.MI", "ISP.MI", "UCG.MI", "ENI.MI", "RACE.MI", "G.MI", "STLAM.MI", "STMMI.MI", "PST.MI", "PRY.MI", "TRN.MI", "SRG.MI", "LDO.MI", "MB.MI", "BAMI.MI", "TIT.MI", "MONC.MI", "CPR.MI", "A2A.MI", "BPE.MI", "NEXI.MI", "AMP.MI", "INW.MI", "HER.MI", "BMED.MI", "FBK.MI", "UNI.MI", "IG.MI", "AZM.MI", "SPM.MI", "TEN.MI", "BZU.MI", "DIA.MI", "IP.MI", "BC.MI", "BMPS.MI", "LTMC.MI", "IVG.MI", "ERG.MI", "PIRC.MI"] },
  SE: { name: "Sweden", label: "Sweden · Nasdaq Stockholm", country: "Sweden", currency: "SEK ",
    indices: [["^OMX", "OMX STOCKHOLM 30"]],
    priceBuckets: ["Any", "Under SEK 50", "SEK 50 to SEK 200", "SEK 200 to SEK 500", "Over SEK 500"],
    symbols: ["INVE-B.ST", "VOLV-B.ST", "ATCO-A.ST", "ASSA-B.ST", "SEB-A.ST", "SWED-A.ST", "HM-B.ST", "ERIC-B.ST", "SAND.ST", "HEXA-B.ST", "SHB-A.ST", "NDA-SE.ST", "ABB.ST", "AZN.ST", "EVO.ST", "ESSITY-B.ST", "EPI-A.ST", "ALFA.ST", "SCA-B.ST", "NIBE-B.ST", "TELIA.ST", "BOL.ST", "TEL2-B.ST", "SKF-B.ST", "LATO-B.ST", "LIFCO-B.ST", "INDU-C.ST", "EQT.ST", "SAAB-B.ST", "SKA-B.ST", "SECU-B.ST", "TREL-B.ST", "GETI-B.ST", "ADDT-B.ST", "SAGA-B.ST", "BALD-B.ST", "SOBI.ST", "AXFO.ST", "INDT.ST", "SSAB-A.ST"] },
  BR: { name: "Brazil", label: "Brazil · B3 (São Paulo)", country: "Brazil", currency: "R$",
    indices: [["^BVSP", "IBOVESPA"]],
    priceBuckets: ["Any", "Under R$10", "R$10 to R$30", "R$30 to R$60", "Over R$60"],
    symbols: ["PETR4.SA", "VALE3.SA", "ITUB4.SA", "BBDC4.SA", "BBAS3.SA", "ABEV3.SA", "WEGE3.SA", "B3SA3.SA", "ITSA4.SA", "BPAC11.SA", "SUZB3.SA", "RENT3.SA", "EQTL3.SA", "RADL3.SA", "PRIO3.SA", "RDOR3.SA", "SBSP3.SA", "VIVT3.SA", "GGBR4.SA", "RAIL3.SA", "LREN3.SA", "TIMS3.SA", "UGPA3.SA", "KLBN11.SA", "CMIG4.SA", "CPLE3.SA", "BBSE3.SA", "ENEV3.SA", "TOTS3.SA", "VBBR3.SA", "AXIA3.SA", "EMBJ3.SA", "HYPE3.SA", "CPFE3.SA", "EGIE3.SA", "SANB11.SA", "TAEE11.SA", "ENGI11.SA", "PSSA3.SA", "MBRF3.SA"] },
  MX: { name: "Mexico", label: "Mexico · BMV", country: "Mexico", currency: "MX$",
    indices: [["^MXX", "S&P/BMV IPC"]],
    priceBuckets: ["Any", "Under MX$20", "MX$20 to MX$100", "MX$100 to MX$300", "Over MX$300"],
    symbols: ["WALMEX.MX", "AMXB.MX", "GFNORTEO.MX", "GMEXICOB.MX", "FEMSAUBD.MX", "CEMEXCPO.MX", "BIMBOA.MX", "GAPB.MX", "ASURB.MX", "KOFUBL.MX", "AC.MX", "TLEVISACPO.MX", "GRUMAB.MX", "PINFRA.MX", "OMAB.MX", "KIMBERA.MX", "GCARSOA1.MX", "GFINBURO.MX", "PE&OLES.MX", "ORBIA.MX", "GENTERA.MX", "BBAJIOO.MX", "CHDRAUIB.MX", "LIVEPOLC-1.MX", "MEGACPO.MX", "LABB.MX", "ALSEA.MX", "CUERVO.MX", "GCC.MX", "BOLSAA.MX", "Q.MX", "RA.MX", "VESTA.MX", "ALPEKA.MX", "FUNO11.MX", "SITES1A-1.MX", "VOLARA.MX", "HERDEZ.MX", "FRAGUAB.MX", "SORIANAB.MX"] },
  SG: { name: "Singapore", label: "Singapore · SGX", country: "Singapore", currency: "S$",
    indices: [["^STI", "STRAITS TIMES INDEX"]],
    priceBuckets: ["Any", "Under S$1", "S$1 to S$5", "S$5 to S$20", "Over S$20"],
    symbols: ["D05.SI", "O39.SI", "U11.SI", "Z74.SI", "C6L.SI", "S68.SI", "C38U.SI", "A17U.SI", "C09.SI", "BN4.SI", "F34.SI", "S63.SI", "9CI.SI", "G13.SI", "Y92.SI", "U96.SI", "BS6.SI", "N2IU.SI", "M44U.SI", "ME8U.SI", "V03.SI", "U14.SI", "D01.SI", "J36.SI", "H78.SI", "C07.SI", "S58.SI", "C52.SI", "5E2.SI", "AJBU.SI", "J69U.SI", "BUOU.SI", "K71U.SI", "T82U.SI", "EMI.SI", "G07.SI", "OV8.SI", "NS8U.SI", "U06.SI", "HMN.SI"] },
  ID: { name: "Indonesia", label: "Indonesia · IDX (Jakarta)", country: "Indonesia", currency: "Rp",
    indices: [["^JKSE", "IDX COMPOSITE"]],
    priceBuckets: ["Any", "Under Rp500", "Rp500 to Rp2,000", "Rp2,000 to Rp10,000", "Over Rp10,000"],
    symbols: ["BBCA.JK", "BBRI.JK", "BMRI.JK", "TLKM.JK", "ASII.JK", "BBNI.JK", "TPIA.JK", "AMMN.JK", "BYAN.JK", "BREN.JK", "UNVR.JK", "ICBP.JK", "INDF.JK", "KLBF.JK", "ADRO.JK", "UNTR.JK", "GOTO.JK", "CPIN.JK", "ANTM.JK", "AMRT.JK", "MDKA.JK", "PGAS.JK", "SMGR.JK", "INCO.JK", "BRPT.JK", "ISAT.JK", "EXCL.JK", "TOWR.JK", "INKP.JK", "PTBA.JK", "MEDC.JK", "AKRA.JK", "ITMG.JK", "BRIS.JK", "HMSP.JK", "GGRM.JK", "TBIG.JK", "JSMR.JK", "MYOR.JK", "ADMR.JK"] },
  MY: { name: "Malaysia", label: "Malaysia · Bursa Malaysia", country: "Malaysia", currency: "RM",
    indices: [["^KLSE", "FTSE BURSA MALAYSIA KLCI"]],
    priceBuckets: ["Any", "Under RM2", "RM2 to RM5", "RM5 to RM20", "Over RM20"],
    symbols: ["1155.KL", "1295.KL", "1023.KL", "5347.KL", "6888.KL", "6947.KL", "5183.KL", "5225.KL", "1066.KL", "5819.KL", "4707.KL", "3816.KL", "4197.KL", "2445.KL", "1961.KL", "6033.KL", "8869.KL", "5285.KL", "6012.KL", "4863.KL", "7084.KL", "5681.KL", "3182.KL", "4715.KL", "1082.KL", "7277.KL", "5296.KL", "4065.KL", "5398.KL", "4677.KL", "6742.KL", "5211.KL", "5168.KL", "7113.KL", "2488.KL", "1015.KL", "5246.KL", "0166.KL", "0097.KL", "5326.KL"] },
  SA: { name: "Saudi Arabia", label: "Saudi Arabia · Tadawul", country: "Saudi Arabia", currency: "SAR ",
    indices: [["^TASI.SR", "TADAWUL ALL SHARE"]],
    priceBuckets: ["Any", "Under SAR 20", "SAR 20 to SAR 50", "SAR 50 to SAR 150", "Over SAR 150"],
    symbols: ["2222.SR", "1120.SR", "1180.SR", "7010.SR", "2010.SR", "1211.SR", "1150.SR", "2082.SR", "1010.SR", "1060.SR", "1050.SR", "7203.SR", "2280.SR", "7020.SR", "1140.SR", "2020.SR", "1080.SR", "4013.SR", "8210.SR", "2380.SR", "5110.SR", "1020.SR", "2290.SR", "4300.SR", "2050.SR", "4002.SR", "7202.SR", "4004.SR", "1111.SR", "4190.SR", "2310.SR", "2350.SR", "4005.SR", "4263.SR", "7030.SR", "1030.SR", "4280.SR", "4250.SR", "8010.SR", "2223.SR"] },
  ZA: { name: "South Africa", label: "South Africa · JSE (Johannesburg)", country: "South Africa", currency: "c",
    indices: [["^J203.JO", "FTSE/JSE ALL SHARE"], ["^J200.JO", "FTSE/JSE TOP 40"]],
    priceBuckets: ["Any", "Under 2,000c", "2,000c to 10,000c", "10,000c to 50,000c", "Over 50,000c"],
    symbols: ["NPN.JO", "PRX.JO", "FSR.JO", "SBK.JO", "CPI.JO", "GFI.JO", "ANG.JO", "BHG.JO", "AGL.JO", "CFR.JO", "BTI.JO", "MTN.JO", "ABG.JO", "NED.JO", "SLM.JO", "SOL.JO", "VOD.JO", "SHP.JO", "IMP.JO", "S32.JO", "GLN.JO", "DSY.JO", "BVT.JO", "BID.JO", "CLS.JO", "OMU.JO", "REM.JO", "PPH.JO", "WHL.JO", "MRP.JO", "NRP.JO", "GRT.JO", "INP.JO", "EXX.JO", "KIO.JO", "SSW.JO", "HAR.JO", "NPH.JO", "OUT.JO", "VAL.JO"] },
};

// The US has its own screener feed, so it is kept apart from SCREENER_MARKETS. These large caps (US filers, one share class
// each) drive the US market page and give US company pages something to be compared with.
export const US_MARKET = { name: "United States", label: "United States · NYSE / Nasdaq", country: "United States", currency: "$",
  indices: [["^GSPC", "S&P 500"], ["^IXIC", "NASDAQ COMPOSITE"], ["^DJI", "DOW JONES"]],
  priceBuckets: ["Any", "Under $20", "$20 to $100", "$100 to $500", "Over $500"],
  symbols: ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "BRK-B", "AVGO", "TSLA", "LLY", "JPM", "V", "WMT", "XOM", "UNH", "MA", "ORCL", "COST", "HD", "PG",
    "JNJ", "NFLX", "ABBV", "BAC", "KO", "CRM", "CVX", "MRK", "AMD", "PEP", "TMO", "ADBE", "WFC", "CSCO", "ACN", "MCD", "ABT", "LIN", "PM", "IBM",
    "GE", "ISRG", "CAT", "INTU", "NOW", "GS", "TXN", "QCOM", "DIS", "VZ", "AMGN", "AXP", "MS", "UBER", "PFE", "T", "BA", "SPGI", "PLTR", "BLK"] };
/** Settings for any market with rows of its own, the US included. */
export const marketConfig = code => (code === "US" ? US_MARKET : Object.hasOwn(SCREENER_MARKETS, code) ? SCREENER_MARKETS[code] : null);

// Some listings are units: one traded unit holds several shares (Brazil "11" units, Mexico CPOs). The company's total
// shares are divided by this before multiplying by the unit price. Checked against US ADR prices, Dec 2026.
export const SHARES_PER_UNIT = { "BPAC11.SA": 3, "SANB11.SA": 2, "ENGI11.SA": 5, "KLBN11.SA": 5, "TAEE11.SA": 3, "TLEVISACPO.MX": 117, "CEMEXCPO.MX": 3,
  // Berkshire reports its share count in class A equivalents; one A share equals 1,500 B shares.
  "BRK-B": 1 / 1500 };
// Recent splits / consolidations whose new share count Yahoo has not restated yet (checked 23 Dec 2026).
// Applied only while the reported count is still the old one, so each entry switches itself off after the restatement.
export const UNRESTATED_SPLITS = {
  "6861.T": { reported: 243e6, factor: 5 },     // 5-for-1, 19 Nov 2026
  "TIT.MI": { reported: 7552e6, factor: 0.1 },  // 1-for-10, 15 Jun 2026
  "8010.SR": { reported: 150e6, factor: 1.5 },  // 3-for-2, 6 Sep 2026
  "4004.SR": { reported: 101e6, factor: 1.2 },  // 6-for-5, 31 Aug 2026
};
/** Number of traded units outstanding, from the reported share count. */
export function tradedUnits(symbol, shares) {
  if (!(shares > 0)) return shares ?? null;
  const u = UNRESTATED_SPLITS[symbol];
  const now = u && Math.abs(shares / u.reported - 1) < 0.03 ? shares * u.factor : shares;
  return now / (SHARES_PER_UNIT[symbol] || 1);
}

const num = v => (typeof v === "number" && Number.isFinite(v) ? v : null);
const round = (v, d = 2) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);

/** Clean daily bars from a Yahoo chart payload (drops null rows and an intraday-duplicate last bar). */
export function barsFromChart(payload) {
  const r = payload?.chart?.result?.[0];
  if (!r) return null;
  const ts = r.timestamp || [], q = r.indicators?.quote?.[0] || {};
  const bars = [], blank = [];
  for (let i = 0; i < ts.length; i++) {
    const c = num(q.close?.[i]);
    if (!(c > 0)) { blank.push(ts[i] * 1000); continue; }
    bars.push({ t: ts[i] * 1000, open: num(q.open?.[i]), high: num(q.high?.[i]), low: num(q.low?.[i]), close: c, volume: num(q.volume?.[i]) });
  }
  // Yahoo sometimes leaves the session just before the latest one blank (seen for every index on 23 Dec 2026). Skipping it
  // would turn "today's change" into a two-day move, so its close is worked back from Yahoo's own session change.
  const m = r.meta || {}, px = num(m.regularMarketPrice), pct = num(m.regularMarketChangePercent);
  if (blank.length && bars.length && px > 0 && pct !== null && pct > -100 && num(m.regularMarketTime)) {
    const day = ms => new Date(ms + (m.gmtoffset || 0) * 1000).toISOString().slice(0, 10), last = day(m.regularMarketTime * 1000);
    const gap = blank.filter(t => day(t) < last).at(-1), prior = bars.filter(b => day(b.t) < last).at(-1);
    if (gap && (!prior || gap > prior.t)) {
      const close = Math.round(px / (1 + pct / 100) * 100) / 100, at = bars.findIndex(b => b.t > gap);
      bars.splice(at < 0 ? bars.length : at, 0, { t: gap, open: null, high: null, low: null, close, volume: null });
    }
  }
  return { meta: m, bars };
}

const sma = (arr, n) => (arr.length >= n ? arr.slice(-n).reduce((a, b) => a + b, 0) / n : null);
function rsi14(closes) {
  if (closes.length < 15) return null;
  let g = 0, l = 0;
  for (let i = 1; i <= 14; i++) { const d = closes[i] - closes[i - 1]; if (d > 0) g += d; else l -= d; }
  g /= 14; l /= 14;
  for (let i = 15; i < closes.length; i++) { const d = closes[i] - closes[i - 1]; g = (g * 13 + Math.max(d, 0)) / 14; l = (l * 13 + Math.max(-d, 0)) / 14; }
  return l === 0 ? 100 : 100 - 100 / (1 + g / l);
}
const retOver = (closes, n) => (closes.length > n ? (closes.at(-1) / closes.at(-1 - n) - 1) * 100 : null);

/** One screener row from a Yahoo chart payload (range 1y, interval 1d). */
export function screenerRow(symbol, payload, { nowMs = Date.now(), country = null } = {}) {
  const parsed = barsFromChart(payload);
  if (!parsed || parsed.bars.length < 2) return null;
  const { meta, bars } = parsed;
  const price = num(meta.regularMarketPrice) ?? bars.at(-1).close;
  const asOf = num(meta.regularMarketTime) ? meta.regularMarketTime * 1000 : bars.at(-1).t;
  if (!(price > 0) || nowMs - asOf > 10 * 86400000) return null; // suspended / delisted
  // Previous close = last completed daily bar before the latest session.
  const dayOf = ms => new Date(ms + (meta.gmtoffset || 0) * 1000).toISOString().slice(0, 10);
  const lastDay = dayOf(asOf);
  const prior = [...bars].reverse().find(b => dayOf(b.t) < lastDay);
  const prevClose = prior?.close ?? null;
  const closes = bars.map(b => b.close);
  if (dayOf(bars.at(-1).t) === lastDay) closes[closes.length - 1] = price; else closes.push(price);
  const vols = bars.map(b => b.volume).filter(v => v > 0);
  const year = bars.filter(b => b.t >= asOf - 365 * 86400000);
  const high52w = Math.max(...year.map(b => b.high ?? b.close), price), low52w = Math.min(...year.map(b => b.low ?? b.close), price);
  // 1-year return by calendar date (trading-day counts differ by market holidays): last close on or before a year ago.
  const yearAgo = asOf - 365 * 86400000;
  const yearBase = bars[0].t <= yearAgo + 3 * 86400000 ? [...bars].reverse().find(b => b.t <= yearAgo + 86400000)?.close ?? null : null;
  const ytdBase = (() => { const y = new Date(asOf).getUTCFullYear(); const b = [...bars].reverse().find(x => new Date(x.t).getUTCFullYear() < y); return b?.close ?? null; })();
  const rets = closes.slice(-21).map((c, i, a) => (i ? Math.log(c / a[i - 1]) : null)).filter(v => v != null);
  const mean = rets.reduce((a, b) => a + b, 0) / (rets.length || 1);
  const vol20 = rets.length >= 10 ? Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (rets.length - 1)) * Math.sqrt(252) * 100 : null;
  const sma50 = sma(closes, 50), sma200 = sma(closes, 200);
  const avgVol20 = vols.length >= 5 ? sma(vols.slice(-21, -1).length ? vols.slice(-21, -1) : vols, Math.min(20, vols.slice(-21, -1).length || vols.length)) : null;
  const volume = num(meta.regularMarketVolume) ?? bars.at(-1).volume;
  return {
    symbol, name: typeof meta.longName === "string" ? meta.longName : meta.shortName || symbol, country,
    exchange: meta.fullExchangeName || meta.exchangeName || null, currency: meta.currency || null,
    sector: null, industry: null,
    price: round(price, 3), prevClose: round(prevClose, 3),
    change: prevClose ? round(price - prevClose, 3) : null, changePct: prevClose ? round((price / prevClose - 1) * 100) : null,
    open: num(meta.regularMarketOpen) ?? bars.at(-1).open, high: num(meta.regularMarketDayHigh) ?? bars.at(-1).high, low: num(meta.regularMarketDayLow) ?? bars.at(-1).low,
    volume, avgVolume20: avgVol20 ? Math.round(avgVol20) : null, relVolume: avgVol20 && volume ? round(volume / avgVol20) : null,
    high52w: round(high52w, 3), low52w: round(low52w, 3),
    sma50: round(sma50, 3), sma200: round(sma200, 3),
    distSma50: sma50 ? round((price / sma50 - 1) * 100) : null, distSma200: sma200 ? round((price / sma200 - 1) * 100) : null,
    perfWeek: round(retOver(closes, 5)), perfMonth: round(retOver(closes, 21)), perfQuarter: round(retOver(closes, 63)),
    perfHalf: round(retOver(closes, 126)), perfYtd: ytdBase ? round((price / ytdBase - 1) * 100) : null, perfYear: yearBase ? round((price / yearBase - 1) * 100) : null,
    rsi14: round(rsi14(closes), 1), volatility20: round(vol20, 1),
    marketCap: null, pe: null, pb: null, dividend: null, beta: null,
    priceAsOf: new Date(asOf).toISOString(), priceSource: "Yahoo Finance chart (delayed, not a live exchange feed)", src: "yahoo",
  };
}

/** Index level row for the strip above the screener. */
export function indexRow(payload) {
  const p = barsFromChart(payload);
  if (!p) return null;
  const price = num(p.meta.regularMarketPrice);
  if (!(price > 0)) return null;
  const asOf = num(p.meta.regularMarketTime) ? p.meta.regularMarketTime * 1000 : p.bars.at(-1)?.t;
  const dayOf = ms => new Date(ms + (p.meta.gmtoffset || 0) * 1000).toISOString().slice(0, 10);
  const prior = [...p.bars].reverse().find(b => dayOf(b.t) < dayOf(asOf));
  // Some indices (CSI 300) come with a single daily bar; then use Yahoo's own session change.
  const dayChg = num(p.meta.fulldayChange) ?? num(p.meta.regularMarketChange);
  const prev = prior?.close ?? (dayChg != null && price - dayChg > 0 ? round(price - dayChg) : null);
  return { value: price, prevClose: prev, change: prev ? round(price - prev) : null, changePct: prev ? round((price / prev - 1) * 100) : null, priceAsOf: new Date(asOf).toISOString() };
}
