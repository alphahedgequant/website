// International screeners: 22 markets (every entry in SCREENER_MARKETS), 50 to 150 of the largest companies each. A company is added
// only when price x reported shares agrees with its published market cap (list checked 24 Dec 2026),
// from Yahoo daily bars (1 year).
// Everything except name/sector/industry is computed here from the price history; fields Yahoo's chart
// endpoint does not carry (market cap, P/E, ...) stay null rather than being estimated.

export const SCREENER_MARKETS = {
  JP: { name: "Japan", label: "Japan · Tokyo (TSE)", country: "Japan", currency: "¥",
    indices: [["^N225", "NIKKEI 225"]],
    priceBuckets: ["Any", "Under ¥1,000", "¥1,000 to ¥5,000", "¥5,000 to ¥20,000", "Over ¥20,000"],
    symbols: ["7203.T", "6758.T", "8306.T", "6861.T", "9984.T", "9983.T", "6098.T", "8035.T", "4063.T", "9432.T", "8316.T", "7974.T", "6501.T", "8058.T", "8001.T",
      "4568.T", "6367.T", "7267.T", "9433.T", "4502.T", "8766.T", "6902.T", "7741.T", "6981.T", "6954.T", "4519.T", "8031.T", "6594.T", "6273.T", "4661.T",
      "8411.T", "7011.T", "6702.T", "6503.T", "2914.T", "3382.T", "4901.T", "6146.T", "6857.T", "7751.T", "5108.T", "8053.T", "8002.T", "9434.T", "4543.T",
      "6723.T", "7269.T", "5401.T", "9020.T", "8801.T", "8591.T", "4452.T", "6178.T", "8725.T", "4503.T", "6326.T", "1925.T", "6752.T", "7733.T", "6301.T",
      "285A.T", "7182.T", "6701.T", "4578.T", "8750.T", "8630.T", "8015.T", "8802.T", "6762.T", "5802.T", "7832.T", "8309.T", "9766.T", "8308.T", "9022.T",
      "8604.T", "4307.T", "2802.T", "5803.T", "1605.T", "6971.T", "4689.T", "4612.T", "6920.T", "8830.T", "4062.T", "5020.T", "8267.T", "9503.T", "9735.T",
      "7013.T", "4684.T", "4507.T", "9101.T", "4004.T", "7936.T", "4091.T", "3659.T", "2502.T", "1802.T", "7453.T", "9104.T", "8601.T", "6988.T", "2503.T",
      "1812.T", "9531.T", "9532.T", "8795.T", "6532.T", "8697.T", "7532.T", "3407.T", "1928.T", "3402.T", "1801.T", "7270.T", "9502.T", "9697.T", "7181.T",
      "9107.T", "9435.T", "9843.T", "8593.T", "7550.T", "6504.T", "8113.T", "6383.T", "8473.T", "7309.T", "7186.T", "7012.T", "7272.T", "5016.T", "6361.T",
      "7259.T", "2801.T", "4911.T", "5713.T", "1803.T", "8331.T", "4768.T", "9201.T", "2587.T", "9602.T", "5334.T", "6479.T", "9021.T", "9202.T", "7701.T"] },
  HK: { name: "Hong Kong", label: "Hong Kong · HKEX", country: "Hong Kong", currency: "HK$",
    indices: [["^HSI", "HANG SENG"], ["^HSCE", "HSCEI"]],
    priceBuckets: ["Any", "Under HK$10", "HK$10 to HK$50", "HK$50 to HK$200", "Over HK$200"],
    symbols: ["0700.HK", "9988.HK", "0005.HK", "1299.HK", "3690.HK", "0939.HK", "1398.HK", "3988.HK", "0941.HK", "2318.HK", "1810.HK", "9618.HK", "9999.HK",
      "1211.HK", "0388.HK", "0883.HK", "0857.HK", "0386.HK", "2628.HK", "0016.HK", "0001.HK", "0002.HK", "0003.HK", "0006.HK", "0012.HK", "0027.HK",
      "1928.HK", "0066.HK", "0823.HK", "1113.HK", "2388.HK", "0688.HK", "1109.HK", "2020.HK", "2331.HK", "0291.HK", "1088.HK", "0267.HK", "2319.HK",
      "0175.HK", "9633.HK", "9961.HK", "9888.HK", "1024.HK", "2269.HK", "0669.HK", "0981.HK", "2382.HK", "0762.HK", "0728.HK", "1093.HK", "2899.HK",
      "1378.HK", "9868.HK", "2015.HK", "0241.HK", "1876.HK", "0868.HK", "0101.HK", "1288.HK", "3750.HK", "3968.HK", "0300.HK", "3328.HK", "1658.HK",
      "2359.HK", "0945.HK", "3308.HK", "0998.HK", "2888.HK", "6160.HK", "0019.HK", "2328.HK", "2475.HK", "6030.HK", "2259.HK", "1276.HK", "1919.HK",
      "2601.HK", "0992.HK", "3993.HK", "2378.HK", "1339.HK", "2513.HK", "2714.HK", "6690.HK", "2611.HK", "3692.HK", "6809.HK", "9992.HK", "2338.HK",
      "1038.HK", "6818.HK", "1816.HK", "2423.HK", "3288.HK", "1766.HK", "3986.HK", "6936.HK", "0788.HK", "1801.HK", "6031.HK", "3606.HK", "1972.HK",
      "1898.HK", "1988.HK", "9987.HK", "1698.HK", "1179.HK", "1347.HK", "2384.HK", "6886.HK", "9973.HK", "2057.HK", "6810.HK", "1776.HK", "1171.HK",
      "6618.HK", "1308.HK", "1929.HK", "1336.HK", "1177.HK", "3808.HK", "6990.HK", "2600.HK", "0836.HK", "6099.HK", "1997.HK", "0316.HK", "0083.HK"] },
  CN: { name: "China", label: "China · Shanghai / Shenzhen (A-shares)", country: "China", currency: "CN¥",
    indices: [["000001.SS", "SSE COMPOSITE"], ["000300.SS", "CSI 300"], ["399001.SZ", "SZSE COMPONENT"]],
    priceBuckets: ["Any", "Under ¥10", "¥10 to ¥50", "¥50 to ¥200", "Over ¥200"],
    symbols: ["600519.SS", "300750.SZ", "601318.SS", "600036.SS", "000858.SZ", "601398.SS", "601288.SS", "601939.SS", "601988.SS", "600900.SS", "601857.SS",
      "600028.SS", "601088.SS", "600276.SS", "000333.SZ", "000651.SZ", "002594.SZ", "601012.SS", "600030.SS", "601166.SS", "600887.SS", "300059.SZ",
      "002415.SZ", "601899.SS", "600309.SS", "000568.SZ", "600809.SS", "002475.SZ", "300760.SZ", "600031.SS", "601328.SS", "600000.SS", "601601.SS",
      "601628.SS", "000001.SZ", "600104.SS", "601668.SS", "601390.SS", "600585.SS", "002714.SZ", "300124.SZ", "688981.SS", "603259.SS", "600050.SS",
      "601728.SS", "600941.SS", "002352.SZ", "300274.SZ", "600438.SS", "601138.SS", "000725.SZ", "600690.SS", "601919.SS", "688111.SS", "300015.SZ",
      "688825.SS", "600938.SS", "601658.SS", "688256.SS", "601998.SS", "300308.SZ", "688041.SS", "688235.SS", "002371.SZ", "688347.SS", "601319.SS",
      "688836.SS", "601225.SS", "600150.SS", "601816.SS", "603993.SS", "601211.SS", "600919.SS", "688820.SS", "688012.SS", "003816.SZ", "002142.SZ",
      "300502.SZ", "600025.SS", "603288.SS", "600406.SS", "601985.SS", "601766.SS", "601818.SS", "601898.SS", "600188.SS", "601869.SS", "603268.SS",
      "688008.SS", "600930.SS", "688795.SS", "000338.SZ", "601009.SS", "601336.SS", "601100.SS", "688072.SS", "600989.SS", "688802.SS", "600016.SS",
      "002050.SZ", "601688.SS", "600660.SS", "000776.SZ", "300033.SZ", "603986.SS", "600018.SS", "300394.SZ", "600183.SS", "601066.SS", "601600.SS",
      "601229.SS", "300433.SZ", "600999.SS", "001248.SZ", "002463.SZ", "600926.SS", "000063.SZ", "300999.SZ", "002384.SZ", "601169.SS", "600019.SS",
      "601111.SS", "600886.SS", "600111.SS", "000792.SZ", "601872.SS", "300604.SZ", "002916.SZ", "601881.SS", "600760.SS", "300408.SZ", "600011.SS",
      "001289.SZ", "603019.SS", "688082.SS", "300498.SZ", "300476.SZ", "600346.SS", "600547.SS", "301666.SZ", "002493.SZ", "001399.SZ", "001232.SZ",
      "688120.SS", "600015.SS", "000166.SZ", "601888.SS", "601633.SS", "600176.SS", "001280.SZ"] },
  UK: { name: "United Kingdom", label: "UK · London (LSE)", country: "UK", currency: "p",
    indices: [["^FTSE", "FTSE 100"], ["^FTMC", "FTSE 250"]],
    priceBuckets: ["Any", "Under 100p", "100p to 500p", "500p to 2,000p", "Over 2,000p"],
    symbols: ["AZN.L", "SHEL.L", "HSBA.L", "ULVR.L", "BP.L", "RIO.L", "GSK.L", "REL.L", "DGE.L", "BATS.L", "LSEG.L", "GLEN.L", "NG.L", "AAL.L", "LLOY.L", "BARC.L",
      "RR.L", "CPG.L", "BA.L", "HLN.L", "PRU.L", "VOD.L", "TSCO.L", "NWG.L", "EXPN.L", "SSE.L", "III.L", "IMB.L", "STAN.L", "LGEN.L", "AV.L", "BT-A.L",
      "SGE.L", "RKT.L", "ANTO.L", "IHG.L", "WPP.L", "BNZL.L", "HLMA.L", "SMIN.L", "ABF.L", "AUTO.L", "SN.L", "KGF.L", "SBRY.L", "MKS.L", "NXT.L", "PSON.L",
      "ITRK.L", "IAG.L", "CNA.L", "UU.L", "SVT.L", "LAND.L", "SGRO.L", "BKG.L", "FRES.L", "ADM.L", "INF.L", "WEIR.L", "BHP.L", "SAN.L", "CCEP.L", "SUNB.L",
      "AIBG.L", "CCH.L", "AAF.L", "S32.L", "DPLM.L", "RTO.L", "MICC.L", "WISE.L", "EDV.L", "MRO.L", "MNG.L", "IMI.L", "HSX.L", "BAB.L", "BGEO.L", "SPX.L",
      "CRDA.L", "CTEC.L", "DCC.L", "STJ.L", "CCC.L", "EZJ.L", "ICG.L", "GAW.L", "ZEG.L", "LMP.L", "WTB.L", "BLND.L", "SEPL.L", "BBY.L", "SCT.L", "BBOX.L",
      "HWDN.L", "ABDN.L", "FRAS.L", "ROR.L", "ITH.L", "RSW.L", "GGP.L", "RMV.L", "BTRW.L", "PSN.L", "HBR.L", "RS1.L", "JD.L", "HIK.L", "INVP.L",
      "QLT.L", "HTWS.L", "OCDO.L", "HILS.L", "PLUS.L", "TATE.L", "UTG.L", "TW.L", "AJB.L", "ITV.L", "JET2.L", "TCAP.L", "INCH.L", "BWY.L", "GRG.L", "CAN.L", "ONT.L", "DLN.L", "HOC.L", "MGNS.L", "HMSO.L", "IWG.L", "KLR.L", "GFTU.L", "RAT.L", "BYG.L", "CMCX.L", "MAB.L", "PFD.L", "OSB.L", "CHG.L", "LRE.L"] },
  DE: { name: "Germany", label: "Germany · Xetra (Frankfurt)", country: "Germany", currency: "€",
    indices: [["^GDAXI", "DAX"], ["^MDAXI", "MDAX"]],
    priceBuckets: ["Any", "Under €20", "€20 to €100", "€100 to €500", "Over €500"],
    symbols: ["SAP.DE", "SIE.DE", "ALV.DE", "DTE.DE", "MUV2.DE", "AIR.DE", "MBG.DE", "BMW.DE", "VOW3.DE", "BAS.DE", "IFX.DE", "DBK.DE", "ENR.DE", "ADS.DE",
      "DB1.DE", "RWE.DE", "EOAN.DE", "DHL.DE", "BAYN.DE", "HEN3.DE", "MRK.DE", "VNA.DE", "BEI.DE", "CBK.DE", "HNR1.DE", "RHM.DE", "MTX.DE", "SY1.DE",
      "P911.DE", "PAH3.DE", "DTG.DE", "CON.DE", "FRE.DE", "FME.DE", "HEI.DE", "SHL.DE", "QIA.DE", "ZAL.DE", "PUM.DE", "BNR.DE", "TLX.DE", "HOT.DE",
      "HLAG.DE", "SRT3.DE", "22UA.DE", "8TRA.DE", "KBX.DE", "UN0.DE", "DWS.DE", "DHER.DE", "G1A.DE", "HAG.DE", "LHA.DE", "NDX1.DE"] },
  FR: { name: "France", label: "France · Euronext Paris", country: "France", currency: "€",
    indices: [["^FCHI", "CAC 40"]],
    priceBuckets: ["Any", "Under €20", "€20 to €100", "€100 to €500", "Over €500"],
    symbols: ["MC.PA", "OR.PA", "RMS.PA", "TTE.PA", "SAN.PA", "AIR.PA", "SU.PA", "AI.PA", "BNP.PA", "EL.PA", "SAF.PA", "CS.PA", "DG.PA", "KER.PA", "RI.PA",
      "BN.PA", "ACA.PA", "GLE.PA", "CAP.PA", "ENGI.PA", "ORA.PA", "SGO.PA", "VIE.PA", "HO.PA", "LR.PA", "DSY.PA", "STLAP.PA", "ML.PA", "PUB.PA", "EN.PA",
      "ERF.PA", "AC.PA", "RNO.PA", "BVI.PA", "URW.PA", "ALO.PA", "STMPA.PA", "TEP.PA", "SW.PA", "VIV.PA", "CDI.PA", "AM.PA", "DIM.PA", "AMUN.PA", "ENX.PA",
      "IPN.PA", "ADP.PA", "LI.PA", "BOL.PA", "BIM.PA", "GET.PA", "FGR.PA", "RXL.PA", "CA.PA", "SPIE.PA", "AYV.PA", "GTT.PA", "SCR.PA", "ABVX.PA",
      "ELIS.PA", "TE.PA", "EDEN.PA", "DEC.PA", "COV.PA", "GFC.PA", "NEX.PA", "FDJU.PA", "AF.PA", "AKE.PA", "SOI.PA", "SOP.PA", "RUI.PA", "LOUP.PA",
      "EXENS.PA", "MF.PA", "ATE.PA", "FII.PA", "VIRP.PA", "RF.PA", "ITP.PA", "SK.PA", "VCT.PA", "RCO.PA", "FR.PA",
      "MMB.PA", "TKO.PA", "VU.PA", "OVH.PA", "BB.PA", "TRI.PA", "COFA.PA", "IDL.PA", "VRLA.PA", "EXA.PA", "NK.PA", "ETL.PA", "FRVIA.PA", "CLARI.PA", "EMEIS.PA", "OPM.PA", "IPS.PA", "TFI.PA", "MMT.PA"] },
  CA: { name: "Canada", label: "Canada · Toronto (TSX)", country: "Canada", currency: "C$",
    indices: [["^GSPTSE", "S&P/TSX COMPOSITE"]],
    priceBuckets: ["Any", "Under C$10", "C$10 to C$50", "C$50 to C$200", "Over C$200"],
    symbols: ["RY.TO", "TD.TO", "SHOP.TO", "ENB.TO", "CNR.TO", "CP.TO", "BMO.TO", "BNS.TO", "CNQ.TO", "BN.TO", "TRI.TO", "CM.TO", "SU.TO", "ATD.TO", "MFC.TO",
      "TRP.TO", "CSU.TO", "WCN.TO", "NTR.TO", "L.TO", "SLF.TO", "IFC.TO", "FFH.TO", "CVE.TO", "ABX.TO", "AEM.TO", "WPM.TO", "FNV.TO", "BCE.TO", "T.TO",
      "QSR.TO", "GIB-A.TO", "DOL.TO", "MG.TO", "POW.TO", "NA.TO", "TECK-B.TO", "CCO.TO", "FTS.TO", "EMA.TO", "BAM.TO", "GWO.TO", "IMO.TO", "TRP-PA.TO",
      "WN.TO", "PPL.TO", "CLS.TO", "ENB-PFK.TO", "H.TO", "ENB-PFE.TO", "PWF-PP.TO", "K.TO", "RCI-A.TO", "WSP.TO", "GFL.TO", "TOU.TO", "RBA.TO", "FM.TO",
      "OVV.TO", "LUN.TO", "PAAS.TO", "IGM.TO", "WCP.TO", "MRU.TO",
      "RCI-B.TO", "IAG.TO", "ALA.TO", "ATZ.TO", "X.TO", "CCL-B.TO", "SAP.TO", "AGI.TO", "KEY.TO", "TIH.TO", "ATRL.TO", "CU.TO", "QBR-B.TO", "STN.TO", "IMG.TO", "CAE.TO", "CPX.TO", "HBM.TO", "CHP-UN.TO", "TFII.TO", "BB.TO", "FTT.TO", "CTC-A.TO", "SOBO.TO", "ELD.TO", "DSG.TO", "EMP-A.TO", "DPM.TO", "FSV.TO", "BTO.TO", "ACO-X.TO", "GIL.TO", "IVN.TO", "EFN.TO", "DFY.TO", "ONEX.TO", "PSK.TO", "AG.TO", "OGC.TO", "MDA.TO", "EIF.TO", "OTEX.TO", "NXE.TO", "TA.TO", "SSRM.TO", "WFG.TO", "MX.TO", "KXS.TO", "NPI.TO", "REI-UN.TO", "AQN.TO", "AC.TO", "GEI.TO", "DOO.TO", "CG.TO", "LNR.TO", "PEY.TO"] },
  AU: { name: "Australia", label: "Australia · ASX", country: "Australia", currency: "A$",
    indices: [["^AXJO", "S&P/ASX 200"], ["^AORD", "ALL ORDINARIES"]],
    priceBuckets: ["Any", "Under A$5", "A$5 to A$20", "A$20 to A$100", "Over A$100"],
    symbols: ["BHP.AX", "CBA.AX", "CSL.AX", "NAB.AX", "WBC.AX", "ANZ.AX", "MQG.AX", "WES.AX", "WDS.AX", "FMG.AX", "GMG.AX", "TLS.AX", "RIO.AX", "WOW.AX", "TCL.AX",
      "ALL.AX", "STO.AX", "QBE.AX", "COL.AX", "SUN.AX", "REA.AX", "XRO.AX", "WTC.AX", "RMD.AX", "JHX.AX", "NST.AX", "S32.AX", "ORG.AX", "SHL.AX", "AMC.AX",
      "BXB.AX", "IAG.AX", "CPU.AX", "MIN.AX", "PLS.AX", "ASX.AX", "SCG.AX", "TLC.AX", "EVN.AX", "APA.AX", "VEU.AX", "SGH.AX", "SIG.AX", "PME.AX", "NWS.AX",
      "FPH.AX", "SOL.AX", "LYC.AX", "BSL.AX", "MPL.AX", "QAN.AX", "RHC.AX", "CDA.AX", "AIA.AX", "MEZ.AX", "VCX.AX", "IFT.AX", "SGP.AX", "CAR.AX", "COH.AX",
      "ORI.AX", "TNE.AX", "REH.AX", "NXT.AX", "CHC.AX", "GPT.AX", "LNW.AX", "SFR.AX", "MCY.AX", "TPG.AX", "PRU.AX", "ALQ.AX", "YAL.AX", "CEN.AX", "ALD.AX",
      "JBH.AX", "CGF.AX", "MGR.AX", "RMS.AX", "CMM.AX", "WHC.AX", "DXS.AX", "CWY.AX", "ANN.AX", "AZJ.AX", "SDF.AX", "AGL.AX", "DNL.AX", "BEN.AX", "ALX.AX",
      "HUB.AX", "L1G.AX", "WGX.AX", "EDV.AX", "TWE.AX", "WOR.AX", "DOW.AX", "AMP.AX", "RRL.AX", "PDI.AX", "HVN.AX", "SEK.AX", "NHC.AX", "EMR.AX", "WAF.AX",
      "BOQ.AX", "TLX.AX", "BRG.AX", "APE.AX", "AUB.AX"] },
  KR: { name: "South Korea", label: "South Korea · KOSPI (KRX)", country: "South Korea", currency: "₩",
    indices: [["^KS11", "KOSPI"], ["^KQ11", "KOSDAQ"]],
    priceBuckets: ["Any", "Under ₩10,000", "₩10,000 to ₩100,000", "₩100,000 to ₩500,000", "Over ₩500,000"],
    symbols: ["005930.KS", "000660.KS", "373220.KS", "207940.KS", "005380.KS", "000270.KS", "068270.KS", "005490.KS", "035420.KS", "051910.KS", "006400.KS",
      "105560.KS", "055550.KS", "012330.KS", "035720.KS", "028260.KS", "066570.KS", "003670.KS", "032830.KS", "086790.KS", "015760.KS", "017670.KS",
      "034730.KS", "096770.KS", "018260.KS", "009150.KS", "033780.KS", "011200.KS", "010130.KS", "003550.KS", "012450.KS", "329180.KS", "009540.KS",
      "042660.KS", "316140.KS", "000810.KS", "010950.KS", "030200.KS", "024110.KS", "259960.KS", "402340.KS", "034020.KS", "010120.KS", "138040.KS",
      "298040.KS", "267260.KS", "086280.KS", "042700.KS", "006800.KS", "028050.KS", "307950.KS", "010140.KS", "272210.KS", "180640.KS", "003490.KS",
      "000150.KS", "267250.KS", "278470.KS", "005830.KS", "047810.KS", "323410.KS", "000720.KS", "064400.KS", "005940.KS", "079550.KS", "090430.KS",
      "443060.KS", "047050.KS", "011070.KS", "071050.KS", "003230.KS", "161390.KS", "064350.KS", "352820.KS", "016360.KS", "078930.KS", "000500.KS",
      "326030.KS", "021240.KS", "039490.KS", "000880.KS", "006260.KS", "032640.KS", "128940.KS", "000100.KS", "007660.KS", "009830.KS", "047040.KS",
      "029780.KS", "241560.KS", "271560.KS", "377300.KS", "175330.KS", "138930.KS", "267270.KS", "062040.KS", "001040.KS", "004020.KS", "353200.KS",
      "008930.KS", "001440.KS", "051900.KS", "018880.KS", "192820.KS"] },
  TW: { name: "Taiwan", label: "Taiwan · TWSE", country: "Taiwan", currency: "NT$",
    indices: [["^TWII", "TAIEX"]],
    priceBuckets: ["Any", "Under NT$50", "NT$50 to NT$200", "NT$200 to NT$1,000", "Over NT$1,000"],
    symbols: ["2330.TW", "2317.TW", "2454.TW", "2308.TW", "2382.TW", "2881.TW", "2882.TW", "2412.TW", "2891.TW", "3711.TW", "2303.TW", "2886.TW", "1216.TW",
      "2884.TW", "2002.TW", "1301.TW", "1303.TW", "2885.TW", "3008.TW", "2357.TW", "2892.TW", "2880.TW", "5880.TW", "2345.TW", "3231.TW", "2379.TW",
      "3034.TW", "2395.TW", "6669.TW", "3045.TW", "4904.TW", "2912.TW", "2207.TW", "1326.TW", "6505.TW", "2883.TW", "2887.TW", "2603.TW", "2609.TW",
      "2615.TW", "2383.TW", "2408.TW", "3037.TW", "3017.TW", "3443.TW", "3653.TW", "2327.TW", "6446.TW", "2059.TW", "2890.TW", "2301.TW", "2344.TW",
      "7769.TW", "2360.TW", "3661.TW", "2368.TW", "4958.TW", "8046.TW", "3036.TW", "2801.TW", "3044.TW", "2618.TW", "3481.TW", "5876.TW", "3665.TW",
      "4938.TW", "6770.TW", "2313.TW", "1519.TW", "2449.TW", "1590.TW", "3533.TW", "3189.TW", "1101.TW", "2376.TW", "2404.TW", "3702.TW", "5871.TW",
      "2834.TW", "2409.TW", "6213.TW", "6526.TW", "1802.TW", "2356.TW", "1402.TW", "2633.TW", "1504.TW", "2049.TW", "6139.TW", "6239.TW", "6285.TW",
      "1605.TW", "2451.TW", "6919.TW", "6415.TW", "2347.TW", "2337.TW", "7750.TW", "8996.TW", "1102.TW", "2324.TW", "3706.TW", "2027.TW", "2377.TW",
      "1476.TW", "8464.TW"] },
  CH: { name: "Switzerland", label: "Switzerland · SIX Swiss Exchange", country: "Switzerland", currency: "CHF ",
    indices: [["^SSMI", "SMI"]],
    priceBuckets: ["Any", "Under CHF 50", "CHF 50 to CHF 200", "CHF 200 to CHF 1,000", "Over CHF 1,000"],
    symbols: ["NESN.SW", "ROP.SW", "NOVN.SW", "UBSG.SW", "ZURN.SW", "ABBN.SW", "CFR.SW", "SREN.SW", "HOLN.SW", "LONN.SW", "GIVN.SW", "SIKA.SW", "ALC.SW",
      "PGHN.SW", "SCMN.SW", "GEBN.SW", "SLHN.SW", "KNIN.SW", "LOGN.SW", "STMN.SW", "SOON.SW", "SGSN.SW", "SCHP.SW", "LISN.SW", "BAER.SW", "VACN.SW",
      "SDZ.SW", "AMRZ.SW", "EMSN.SW", "BARN.SW", "UHR.SW", "AVOL.SW", "SPSN.SW", "BKW.SW", "FHZN.SW", "GALE.SW", "TEMN.SW", "ADEN.SW", "VZN.SW", "ACLN.SW",
      "HBAN.SW", "BCVN.SW", "BEAN.SW", "PSPN.SW", "YPSN.SW", "SUN.SW", "LUKN.SW", "SFSN.SW", "EMMN.SW", "DKSH.SW", "SQN.SW", "GF.SW", "BANB.SW", "VONN.SW",
      "EFGN.SW", "DESN.SW", "SGKN.SW", "BEKN.SW", "BUCN.SW", "TECN.SW", "CLN.SW", "LLBN.SW", "HUBN.SW", "SRAIL.SW", "ALLN.SW", "SFZN.SW", "ZUGER.SW",
      "SUNN.SW", "SMG.SW", "DOKA.SW", "CMBN.SW", "MOBN.SW", "BCGE.SW", "WKBN.SW"] },
  NL: { name: "Netherlands", label: "Netherlands · Euronext Amsterdam", country: "Netherlands", currency: "€",
    indices: [["^AEX", "AEX"]],
    priceBuckets: ["Any", "Under €20", "€20 to €100", "€100 to €500", "Over €500"],
    symbols: ["ASML.AS", "SHELL.AS", "UNA.AS", "PRX.AS", "INGA.AS", "REN.AS", "ADYEN.AS", "HEIA.AS", "AD.AS", "WKL.AS", "PHIA.AS", "UMG.AS", "ASM.AS", "DSFIR.AS",
      "KPN.AS", "NN.AS", "ABN.AS", "AKZA.AS", "ASRNL.AS", "AGN.AS", "BESI.AS", "IMCD.AS", "RAND.AS", "EXO.AS", "MT.AS", "CVC.AS", "VPK.AS", "AALB.AS",
      "SBMO.AS", "ARCAD.AS", "BFIT.AS", "LIGHT.AS", "TWEKA.AS", "FUR.AS", "CTPNV.AS", "APAM.AS", "BAMNB.AS", "HEIJM.AS", "AMG.AS", "THEON.AS", "CCEP.AS",
      "HEIO.AS", "HAL.AS", "MICC.AS", "CSG.AS", "ALLFG.AS", "BNJ.AS", "VLK.AS", "LKFT.AS", "HAVAS.AS", "ECMPA.AS", "CRBN.AS", "FAST.AS", "FLOW.AS",
      "FERGR.AS", "WHA.AS", "PHARM.AS", "ACOMO.AS", "NEDAP.AS", "FFARM.AS", "TOM2.AS", "SLIGR.AS"] },
  ES: { name: "Spain", label: "Spain · Madrid (BME)", country: "Spain", currency: "€",
    indices: [["^IBEX", "IBEX 35"]],
    priceBuckets: ["Any", "Under €5", "€5 to €20", "€20 to €100", "Over €100"],
    symbols: ["ITX.MC", "IBE.MC", "SAN.MC", "BBVA.MC", "CABK.MC", "TEF.MC", "FER.MC", "AENA.MC", "AMS.MC", "REP.MC", "CLNX.MC", "ELE.MC", "NTGY.MC", "ACS.MC",
      "IAG.MC", "SAB.MC", "BKT.MC", "MAP.MC", "RED.MC", "ENG.MC", "MRL.MC", "COL.MC", "GRF.MC", "ANA.MC", "ANE.MC", "LOG.MC", "SCYR.MC", "ROVI.MC",
      "PUIG.MC", "MTS.MC", "ACX.MC", "FDR.MC", "UNI.MC", "IDR.MC", "SLR.MC", "VIS.MC", "CIE.MC", "EBRO.MC", "GEST.MC", "VID.MC", "FCC.MC", "CIRSA.MC",
      "DIA.MC", "TRE.MC", "ENO.MC", "MEL.MC", "CAF.MC", "ALM.MC", "DIGIS.MC", "HOME.MC", "HBX.MC", "ART.MC", "IMC.MC", "GRE.MC", "PSG.MC", "MVC.MC",
      "FAE.MC", "RLIA.MC", "LDA.MC", "A3M.MC", "AEDAS.MC", "PHM.MC", "CASH.MC", "R4.MC", "CBAV.MC", "COXG.MC"] },
  IT: { name: "Italy", label: "Italy · Borsa Italiana (Milan)", country: "Italy", currency: "€",
    indices: [["FTSEMIB.MI", "FTSE MIB"]],
    priceBuckets: ["Any", "Under €5", "€5 to €20", "€20 to €100", "Over €100"],
    symbols: ["ENEL.MI", "ISP.MI", "UCG.MI", "ENI.MI", "RACE.MI", "G.MI", "STLAM.MI", "STMMI.MI", "PST.MI", "PRY.MI", "TRN.MI", "SRG.MI", "LDO.MI", "MB.MI",
      "BAMI.MI", "TIT.MI", "MONC.MI", "CPR.MI", "A2A.MI", "BPE.MI", "NEXI.MI", "AMP.MI", "INW.MI", "HER.MI", "BMED.MI", "FBK.MI", "UNI.MI", "IG.MI",
      "AZM.MI", "SPM.MI", "TEN.MI", "BZU.MI", "DIA.MI", "IP.MI", "BC.MI", "BMPS.MI", "LTMC.MI", "IVG.MI", "ERG.MI", "PIRC.MI", "TPRO.MI", "EDNR.MI",
      "CE.MI", "DLG.MI", "BGN.MI", "SOL.MI", "FCT.MI", "REY.MI", "MAIRE.MI", "ACE.MI", "DAN.MI", "CRL.MI", "BRE.MI", "ENAV.MI", "TGYM.MI", "IRE.MI",
      "CEM.MI", "WBD.MI", "BFG.MI", "ANIM.MI", "AVIO.MI", "BDB.MI", "MFEB.MI", "LUVE.MI", "TIP.MI", "ELN.MI", "OVS.MI", "COM.MI", "ICOS.MI", "SES.MI",
      "MOL.MI", "SL.MI", "CMB.MI", "DNR.MI", "RWAY.MI", "GVS.MI", "CALT.MI", "NWL.MI", "ITM.MI", "ARIS.MI", "ICOP.MI", "PHIL.MI", "YACHT.MI", "PHN.MI",
      "ARN.MI", "OROX.MI", "SFER.MI", "PIA.MI", "SFL.MI", "NXT.MI", "CIR.MI", "TXT.MI", "ASC.MI", "REVO.MI", "IOT.MI"] },
  SE: { name: "Sweden", label: "Sweden · Nasdaq Stockholm", country: "Sweden", currency: "SEK ",
    indices: [["^OMX", "OMX STOCKHOLM 30"]],
    priceBuckets: ["Any", "Under SEK 50", "SEK 50 to SEK 200", "SEK 200 to SEK 500", "Over SEK 500"],
    symbols: ["INVE-B.ST", "VOLV-B.ST", "ATCO-A.ST", "ASSA-B.ST", "SEB-A.ST", "SWED-A.ST", "HM-B.ST", "ERIC-B.ST", "SAND.ST", "HEXA-B.ST", "SHB-A.ST", "NDA-SE.ST",
      "ABB.ST", "AZN.ST", "EVO.ST", "ESSITY-B.ST", "EPI-A.ST", "ALFA.ST", "SCA-B.ST", "NIBE-B.ST", "TELIA.ST", "BOL.ST", "TEL2-B.ST", "SKF-B.ST",
      "LATO-B.ST", "LIFCO-B.ST", "INDU-C.ST", "EQT.ST", "SAAB-B.ST", "SKA-B.ST", "SECU-B.ST", "TREL-B.ST", "GETI-B.ST", "ADDT-B.ST", "SAGA-B.ST",
      "BALD-B.ST", "SOBI.ST", "AXFO.ST", "INDT.ST", "SSAB-A.ST", "NOKIA-SEK.ST", "SAMPO-SEK.ST", "8TRA.ST", "LUND-B.ST", "BEIJ-B.ST", "ALIV-SDB.ST",
      "SAVE.ST", "SECT-B.ST", "STE-R.ST", "AZA.ST", "MYCR.ST", "CAST.ST", "SWEC-B.ST", "NOBA.ST", "CAMX.ST", "LAGR-B.ST", "AAK.ST", "HOLM-B.ST",
      "MCOV-B.ST", "LOOMIS.ST", "ASMDEE-B.ST", "PNDX-B.ST", "CLAS-B.ST", "BIOA-B.ST", "BRAV.ST", "HPOL-B.ST", "SINCH.ST", "ROKO-B.ST", "ASKER.ST",
      "PEAB-B.ST", "CATE.ST", "IPCO.ST", "VOLCAR-B.ST", "WALL-B.ST", "HMS.ST", "WIHL.ST", "YUBICO.ST", "MTRS.ST", "ALLEI.ST", "BURE.ST", "BUFAB.ST",
      "HUFV-A.ST", "THULE.ST", "SHOT.ST", "EMBRAC-B.ST", "OEM-B.ST", "VIMIAN.ST", "ALIF-B.ST", "FABG.ST", "AQ.ST", "EKTA-B.ST", "INTEA-B.ST"] },
  BR: { name: "Brazil", label: "Brazil · B3 (São Paulo)", country: "Brazil", currency: "R$",
    indices: [["^BVSP", "IBOVESPA"]],
    priceBuckets: ["Any", "Under R$10", "R$10 to R$30", "R$30 to R$60", "Over R$60"],
    symbols: ["PETR4.SA", "VALE3.SA", "ITUB4.SA", "BBDC4.SA", "BBAS3.SA", "ABEV3.SA", "WEGE3.SA", "B3SA3.SA", "ITSA4.SA", "BPAC11.SA", "SUZB3.SA", "RENT3.SA",
      "EQTL3.SA", "RADL3.SA", "PRIO3.SA", "RDOR3.SA", "SBSP3.SA", "VIVT3.SA", "GGBR4.SA", "RAIL3.SA", "LREN3.SA", "TIMS3.SA", "UGPA3.SA", "KLBN11.SA",
      "CMIG4.SA", "CPLE3.SA", "BBSE3.SA", "ENEV3.SA", "TOTS3.SA", "VBBR3.SA", "AXIA3.SA", "EMBJ3.SA", "HYPE3.SA", "CPFE3.SA", "EGIE3.SA", "SANB11.SA",
      "TAEE11.SA", "ENGI11.SA", "PSSA3.SA", "MBRF3.SA", "CXSE3.SA", "MOTV3.SA", "ISAE3.SA", "CMIN3.SA", "CSMG3.SA", "PASS3.SA", "GOAU4.SA", "MULT3.SA",
      "ALOS3.SA", "ASAI3.SA", "AURE3.SA", "SMFT3.SA", "CSAN3.SA", "FLRY3.SA", "ALUP3.SA", "SAPR3.SA", "SAPR4.SA", "GMAT3.SA", "SLCE3.SA", "CURY3.SA",
      "GGPS3.SA", "CYRE3.SA", "MGLU3.SA", "BRSR3.SA", "ALPA4.SA", "JHSF3.SA", "CLSC4.SA", "ABCB4.SA", "BRAP4.SA", "TTEN3.SA", "USIM5.SA", "NATU3.SA",
      "FRAS3.SA", "SMTO3.SA", "INTB3.SA", "MDIA3.SA", "BRAV3.SA", "DIRR3.SA", "UNIP6.SA", "ECOR3.SA", "IRBR3.SA", "HBSA3.SA"] },
  MX: { name: "Mexico", label: "Mexico · BMV", country: "Mexico", currency: "MX$",
    indices: [["^MXX", "S&P/BMV IPC"]],
    priceBuckets: ["Any", "Under MX$20", "MX$20 to MX$100", "MX$100 to MX$300", "Over MX$300"],
    symbols: ["WALMEX.MX", "AMXB.MX", "GFNORTEO.MX", "GMEXICOB.MX", "FEMSAUBD.MX", "CEMEXCPO.MX", "BIMBOA.MX", "GAPB.MX", "ASURB.MX", "KOFUBL.MX", "AC.MX",
      "TLEVISACPO.MX", "GRUMAB.MX", "PINFRA.MX", "OMAB.MX", "KIMBERA.MX", "GCARSOA1.MX", "GFINBURO.MX", "PE&OLES.MX", "ORBIA.MX", "GENTERA.MX",
      "BBAJIOO.MX", "CHDRAUIB.MX", "LIVEPOLC-1.MX", "MEGACPO.MX", "LABB.MX", "ALSEA.MX", "CUERVO.MX", "GCC.MX", "BOLSAA.MX", "Q.MX", "RA.MX", "VESTA.MX",
      "ALPEKA.MX", "FUNO11.MX", "SITES1A-1.MX", "VOLARA.MX", "HERDEZ.MX", "FRAGUAB.MX", "SORIANAB.MX", "TBBBN.MX", "SIGMAFA.MX", "MFRISCOA-1.MX",
      "NAFTRACISHRS.MX", "ICHB.MX", "DANHOS13.MX", "FMTY14.MX", "FIBRAMQ12.MX", "LASITE.MX", "GBMO.MX"] },
  SG: { name: "Singapore", label: "Singapore · SGX", country: "Singapore", currency: "S$",
    indices: [["^STI", "STRAITS TIMES INDEX"]],
    priceBuckets: ["Any", "Under S$1", "S$1 to S$5", "S$5 to S$20", "Over S$20"],
    symbols: ["D05.SI", "O39.SI", "U11.SI", "Z74.SI", "C6L.SI", "S68.SI", "C38U.SI", "A17U.SI", "C09.SI", "BN4.SI", "F34.SI", "S63.SI", "9CI.SI", "G13.SI",
      "Y92.SI", "U96.SI", "BS6.SI", "N2IU.SI", "M44U.SI", "ME8U.SI", "V03.SI", "U14.SI", "D01.SI", "J36.SI", "H78.SI", "C07.SI", "S58.SI", "C52.SI",
      "5E2.SI", "AJBU.SI", "J69U.SI", "BUOU.SI", "K71U.SI", "T82U.SI", "EMI.SI", "G07.SI", "OV8.SI", "NS8U.SI", "U06.SI", "HMN.SI", "Q0F.SI", "S07.SI",
      "TQ5.SI", "EB5.SI", "CJLU.SI", "S59.SI", "A7RU.SI", "VC2.SI", "E5H.SI", "U10.SI", "H02.SI", "C2PU.SI", "H15.SI", "AIY.SI", "P8Z.SI", "CC3.SI",
      "F17.SI", "JYEU.SI", "8YZ.SI", "TS0U.SI", "F99.SI", "8C8U.SI", "AGS.SI", "9A4U.SI", "558.SI"] },
  ID: { name: "Indonesia", label: "Indonesia · IDX (Jakarta)", country: "Indonesia", currency: "Rp",
    indices: [["^JKSE", "IDX COMPOSITE"]],
    priceBuckets: ["Any", "Under Rp500", "Rp500 to Rp2,000", "Rp2,000 to Rp10,000", "Over Rp10,000"],
    symbols: ["BBCA.JK", "BBRI.JK", "BMRI.JK", "TLKM.JK", "ASII.JK", "BBNI.JK", "TPIA.JK", "AMMN.JK", "BYAN.JK", "BREN.JK", "UNVR.JK", "ICBP.JK", "INDF.JK",
      "KLBF.JK", "ADRO.JK", "UNTR.JK", "GOTO.JK", "CPIN.JK", "ANTM.JK", "AMRT.JK", "MDKA.JK", "PGAS.JK", "SMGR.JK", "INCO.JK", "BRPT.JK", "ISAT.JK",
      "EXCL.JK", "TOWR.JK", "INKP.JK", "PTBA.JK", "MEDC.JK", "AKRA.JK", "ITMG.JK", "BRIS.JK", "HMSP.JK", "GGRM.JK", "TBIG.JK", "JSMR.JK", "MYOR.JK",
      "ADMR.JK", "DNET.JK", "SMMA.JK", "SRAJ.JK", "CASA.JK", "AADI.JK", "EMAS.JK", "BNLI.JK", "BUMI.JK", "MEGA.JK", "BDMN.JK", "PANI.JK", "NCKL.JK",
      "IMPC.JK", "CDIA.JK", "MBMA.JK", "GEMS.JK", "PGUN.JK", "CUAN.JK", "BNGA.JK", "CMRY.JK", "TAPG.JK", "PGEO.JK", "BRMS.JK", "NISP.JK", "PTRO.JK",
      "BINA.JK", "SRTG.JK", "BELI.JK", "TINS.JK", "ARCI.JK", "ULTJ.JK", "JARR.JK", "MDIY.JK", "INTP.JK", "AVIA.JK", "MIKA.JK", "AALI.JK", "SILO.JK",
      "PNBN.JK", "MTEL.JK", "ADES.JK", "MKPI.JK", "SUPA.JK", "SMAR.JK", "MAPA.JK", "PWON.JK", "JPFA.JK", "MAPI.JK", "JRPT.JK", "TKIM.JK"] },
  MY: { name: "Malaysia", label: "Malaysia · Bursa Malaysia", country: "Malaysia", currency: "RM",
    indices: [["^KLSE", "FTSE BURSA MALAYSIA KLCI"]],
    priceBuckets: ["Any", "Under RM2", "RM2 to RM5", "RM5 to RM20", "Over RM20"],
    symbols: ["1155.KL", "1295.KL", "1023.KL", "5347.KL", "6888.KL", "6947.KL", "5183.KL", "5225.KL", "1066.KL", "5819.KL", "4707.KL", "3816.KL", "4197.KL",
      "2445.KL", "1961.KL", "6033.KL", "8869.KL", "5285.KL", "6012.KL", "4863.KL", "7084.KL", "5681.KL", "3182.KL", "4715.KL", "1082.KL", "7277.KL",
      "5296.KL", "4065.KL", "5398.KL", "4677.KL", "6742.KL", "5211.KL", "5168.KL", "7113.KL", "2488.KL", "1015.KL", "5246.KL", "0166.KL", "0097.KL",
      "5326.KL", "5555.KL", "2089.KL", "5249.KL", "5235SS.KL", "5227.KL", "5031.KL", "3336.KL", "5358.KL", "5878.KL", "5263.KL", "0128.KL", "1899.KL",
      "3689.KL", "5273.KL", "5337.KL", "5288.KL", "5176.KL", "5209.KL", "1818.KL", "0151.KL", "3867.KL", "7293.KL", "5212.KL", "5292.KL", "5185.KL",
      "3034.KL", "8621.KL", "8206.KL", "3301.KL", "0208.KL", "5286.KL", "5340.KL", "4731.KL", "5053.KL", "5309.KL", "5606.KL", "5005.KL", "5102.KL",
      "5126.KL", "2291.KL", "5323.KL", "5258.KL", "2836.KL", "3255.KL", "5306.KL", "5200.KL", "4006.KL", "1171.KL", "5357.KL", "7161.KL"] },
  SA: { name: "Saudi Arabia", label: "Saudi Arabia · Tadawul", country: "Saudi Arabia", currency: "SAR ",
    indices: [["^TASI.SR", "TADAWUL ALL SHARE"]],
    priceBuckets: ["Any", "Under SAR 20", "SAR 20 to SAR 50", "SAR 50 to SAR 150", "Over SAR 150"],
    symbols: ["2222.SR", "1120.SR", "1180.SR", "7010.SR", "2010.SR", "1211.SR", "1150.SR", "2082.SR", "1010.SR", "1060.SR", "1050.SR", "7203.SR", "2280.SR",
      "7020.SR", "1140.SR", "2020.SR", "1080.SR", "4013.SR", "8210.SR", "2380.SR", "5110.SR", "1020.SR", "2290.SR", "4300.SR", "2050.SR", "4002.SR",
      "7202.SR", "4004.SR", "1111.SR", "4190.SR", "2310.SR", "2350.SR", "4005.SR", "4263.SR", "7030.SR", "1030.SR", "4280.SR", "4250.SR", "8010.SR",
      "2223.SR", "4030.SR", "6015.SR", "4325.SR", "2382.SR", "4142.SR", "4100.SR", "2083.SR", "4164.SR", "8313.SR", "4200.SR", "1303.SR", "8230.SR",
      "1212.SR", "7200.SR", "4015.SR", "2381.SR", "4090.SR", "2250.SR", "4264.SR", "4310.SR", "4017.SR", "4321.SR", "2270.SR", "2330.SR", "4084.SR",
      "4003.SR", "4020.SR", "4220.SR", "1322.SR", "4072.SR", "2230.SR", "1810.SR", "3040.SR", "2080.SR", "1321.SR", "4161.SR", "4018.SR", "2060.SR",
      "4291.SR", "6004.SR", "8200.SR", "1830.SR", "3020.SR", "3030.SR", "4031.SR", "6010.SR", "4150.SR", "4165.SR", "4322.SR", "2283.SR", "4210.SR",
      "4001.SR", "2320.SR", "4163.SR", "4162.SR", "4007.SR", "2190.SR", "4019.SR", "2070.SR", "4260.SR"] },
  ZA: { name: "South Africa", label: "South Africa · JSE (Johannesburg)", country: "South Africa", currency: "c",
    indices: [["^J203.JO", "FTSE/JSE ALL SHARE"], ["^J200.JO", "FTSE/JSE TOP 40"]],
    priceBuckets: ["Any", "Under 2,000c", "2,000c to 10,000c", "10,000c to 50,000c", "Over 50,000c"],
    symbols: ["NPN.JO", "PRX.JO", "FSR.JO", "SBK.JO", "CPI.JO", "GFI.JO", "ANG.JO", "BHG.JO", "AGL.JO", "CFR.JO", "BTI.JO", "MTN.JO", "ABG.JO", "NED.JO", "SLM.JO",
      "SOL.JO", "VOD.JO", "SHP.JO", "IMP.JO", "S32.JO", "GLN.JO", "DSY.JO", "BVT.JO", "BID.JO", "CLS.JO", "OMU.JO", "REM.JO", "PPH.JO", "WHL.JO", "MRP.JO",
      "NRP.JO", "GRT.JO", "INP.JO", "EXX.JO", "KIO.JO", "SSW.JO", "HAR.JO", "NPH.JO", "OUT.JO", "VAL.JO", "ANH.JO", "CHB.JO", "RNI.JO", "APN.JO", "MNP.JO",
      "SHC.JO", "QLT.JO", "SNT.JO", "CNP.JO", "PHP.JO", "MTM.JO", "PAN.JO", "HMN.JO", "TBS.JO", "RDF.JO", "FTA.JO", "BOX.JO", "KST.JO", "TKG.JO", "DRD.JO",
      "N91.JO", "SRE.JO", "PMR.JO", "FFB.JO", "ADH.JO", "AVI.JO", "ARI.JO", "RES.JO", "BYI.JO", "HYP.JO", "NTC.JO", "GND.JO", "DCP.JO", "PIK.JO", "OMN.JO",
      "LHC.JO", "TGA.JO", "LTE.JO", "OPA.JO", "MTH.JO"] },
};

// The US has its own screener feed, so it is kept apart from SCREENER_MARKETS. These large caps (US filers, one share class
// each) drive the US market page and give US company pages something to be compared with.
export const US_MARKET = { name: "United States", label: "United States · NYSE / Nasdaq", country: "United States", currency: "$",
  indices: [["^GSPC", "S&P 500"], ["^IXIC", "NASDAQ COMPOSITE"], ["^DJI", "DOW JONES"]],
  priceBuckets: ["Any", "Under $20", "$20 to $100", "$100 to $500", "Over $500"],
  symbols: ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "BRK-B", "AVGO", "TSLA", "LLY", "JPM", "V", "WMT", "XOM", "UNH", "MA", "ORCL", "COST", "HD", "PG",
      "JNJ", "NFLX", "ABBV", "BAC", "KO", "CRM", "CVX", "MRK", "AMD", "PEP", "TMO", "ADBE", "WFC", "CSCO", "ACN", "MCD", "ABT", "LIN", "PM", "IBM", "GE",
      "ISRG", "CAT", "INTU", "NOW", "GS", "TXN", "QCOM", "DIS", "VZ", "AMGN", "AXP", "MS", "UBER", "PFE", "T", "BA", "SPGI", "PLTR", "BLK", "SPCX", "ANT",
      "MU", "PANW", "INTC", "ANET", "RTX", "CRWD", "AMAT", "SHOP", "LRCX", "DELL", "GEV", "GILD", "APH", "WELL", "C", "KLAC", "TMUS", "NEE", "ADI", "DE",
      "UNP", "DHR", "SCHW", "APP", "COP", "TJX", "MRVL", "FTNT", "LMT", "NET", "STX", "CB", "WDC", "VRTX", "PGR", "ETN", "MO", "MCK", "PLD", "ADP", "SCCO",
      "LOW", "PH", "SBUX", "BMY", "MDT", "CME", "SYK", "BKNG", "NEM", "SO", "REGN", "ABNB", "HCA", "EQIX", "SNOW", "COF", "MAR", "GD", "VLO", "MRNA",
      "CVS", "ICE", "MRSH", "PWR", "DUK", "MPC", "CEG",
      "HWM", "PSX", "UPS", "CMCSA", "MMM", "BNY", "WM", "GLW", "MSI", "AMT", "WMB", "CSX", "EMR", "CTAS", "TT", "MNST", "JCI", "ECL", "SHW", "MCO", "KKR", "ELV", "RCL", "USB", "NOC", "SNPS", "MDLZ", "PNC", "ITW", "TRV", "HLT", "CDNS", "GM", "CL", "DASH", "EOG", "RSG", "KMI", "NSC", "FCX", "HON", "TGT", "AJG", "FDX", "VRT", "ORLY", "MPWR", "TDG", "DDOG", "URI", "CI", "AON", "COR", "SLB", "AEP", "APO", "HOOD", "BSX", "GWW", "DLR", "HPE", "APD", "ALL", "CAH", "NDAQ", "LNG", "ROST", "CMI", "NUE", "PSA", "EW", "FAST", "OKE", "D", "MET", "BDX", "IDXX", "AFL", "O", "PCAR", "AME", "DAL", "RBLX", "KEYS", "HUM", "OXY", "A", "SRE", "LHX", "XEL", "TFC", "FANG", "ETR", "F"] };
/** Settings for any market with rows of its own, the US included. */
export const marketConfig = code => (code === "US" ? US_MARKET : Object.hasOwn(SCREENER_MARKETS, code) ? SCREENER_MARKETS[code] : null);

// Some listings are units: one traded unit holds several shares (Brazil "11" units, Mexico CPOs). The company's total
// shares are divided by this before multiplying by the unit price. Checked against US ADR prices, Dec 2026.
export const SHARES_PER_UNIT = { "BPAC11.SA": 3, "SANB11.SA": 2, "ENGI11.SA": 5, "KLBN11.SA": 5, "TAEE11.SA": 3, "TLEVISACPO.MX": 117, "CEMEXCPO.MX": 3,
  // Berkshire reports its share count in class A equivalents; one A share equals 1,500 B shares.
  "BRK-B": 1 / 1500,
  // Ten of ResMed's Australian units make one share.
  "RMD.AX": 1 / 10 };
// Market cap worked out from the reported share count does not match the published one (preferred shares, partnership units,
// several share classes). Checked 24 Dec 2026: market cap and per-share ratios stay blank rather than wrong.
export const SHARES_UNCERTAIN = new Set(["601919.SS", "QSR.TO", "005380.KS", "035720.KS", "LISN.SW", "EXO.AS", "AMP.MI", "FEMSAUBD.MX", "K71U.SI"]);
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
  if (SHARES_UNCERTAIN.has(symbol)) return null;
  if (!(shares > 0)) return shares ?? null;
  const u = UNRESTATED_SPLITS[symbol];
  const now = u && Math.abs(shares / u.reported - 1) < 0.03 ? shares * u.factor : shares;
  return now / (SHARES_PER_UNIT[symbol] || 1);
}

const num = v => (typeof v === "number" && Number.isFinite(v) ? v : null);
const round = (v, d = 2) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);

/** Some histories switch between rand and cents (or pounds and pence) part-way. Splits are already adjusted, so a one-day
 * move of twentyfold or more is a change of unit: only the prices after the last one can be compared. Returns where they start. */
export function unitJump(closes) {
  for (let i = closes.length - 1; i > 0; i--) { const r = closes[i] / closes[i - 1]; if (r > 20 || r < 0.05) return i; }
  return 0;
}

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
  return { meta: m, bars: bars.slice(unitJump(bars.map(b => b.close))) };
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
