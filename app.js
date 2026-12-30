// =====================================================================
// SpecTune — Motor de Cálculo Oficial (Fiel ao app main.py)
// =====================================================================

const DEMO_VEHICLES = [
  { name: "Ford GT 2017", cls: "S1 898", weight: 1385, power: 656, dist: 43, drive: "RWD" },
  { name: "Acura NSX Tipo S 2022", cls: "S1 734", weight: 1754, power: 600, dist: 42, drive: "AWD" },
  { name: "Alfa Romeo Giulia GTAm 2021", cls: "S1 711", weight: 1520, power: 532, dist: 50, drive: "RWD" },
  { name: "2023 Chevrolet Corvette Z06", cls: "S1 763", weight: 1561, power: 670, dist: 40, drive: "RWD" },
  { name: "2014 Lamborghini Huracán LP 610-4", cls: "S1 738", weight: 1422, power: 602, dist: 43, drive: "AWD" },
  { name: "Porsche 911 GT3 2004", cls: "A 674", weight: 1380, power: 493, dist: 50, drive: "RWD" },
  { name: "BMW M3 GTS 2010", cls: "A 678", weight: 1530, power: 444, dist: 52, drive: "RWD" },
  { name: "Nissan Skyline GT-R 1998", cls: "B 547", weight: 1560, power: 280, dist: 55, drive: "AWD" },
  { name: "2004 Subaru IMPREZA WRX STI", cls: "B 552", weight: 1470, power: 280, dist: 56, drive: "AWD" },
  { name: "1995 Formula Drift #34 Toyota Supra MkIV", cls: "S1 759", weight: 1361, power: 1000, dist: 53, drive: "RWD" },
];

const PRESETS_AERO = {
  velocidade: { ratio: 0.06, dist_t: 0.60 },
  equilibrado: { ratio: 0.10, dist_t: 0.55 },
  curva: { ratio: 0.14, dist_t: 0.50 },
};

const CORRECAO_TRACAO = { RWD: 0.06, AWD: 0.03, FWD: -0.04 };

const ALINHAMENTOS = {
  estrada: { camb_d: "-1.8°", camb_t: "-1.0°", toe_d: "0.0°", toe_t: "0.0°", caster: "5.8°" },
  touge:   { camb_d: "-1.8°", camb_t: "-1.0°", toe_d: "0.0°", toe_t: "0.0°", caster: "5.8°" },
  rali:    { camb_d: "-1.0°", camb_t: "-0.7°", toe_d: "0.0°", toe_t: "0.0°", caster: "6.3°" },
  offroad: { camb_d: "-1.0°", camb_t: "-0.7°", toe_d: "0.0°", toe_t: "0.0°", caster: "6.3°" },
  drift:   { camb_d: "-4.3°", camb_t: "-0.4°", toe_d: "+0.3°", toe_t: "0.0°", caster: "7.0°" },
  drag:    { camb_d: "0.0°",  camb_t: "0.0°",  toe_d: "0.0°",  toe_t: "0.0°", caster: "7.0°" },
};

const LATERAL_G_TARGETS = {
  B:  { low: [0.93, 0.97], high: [0.97, 1.00] },
  A:  { low: [1.15, 1.15], high: [1.25, 1.25] },
  S1: { low: [1.28, 1.30], high: [1.50, 1.50] },
  S2: { low: [1.76, 1.80], high: [2.24, 2.50] },
  R:  { low: [1.87, 1.90], high: [2.55, 2.70] },
};

function calcularAero(peso, preset, potencia, tracao, modalidade, distDiant) {
  const maxBarra = Math.max(1.0, peso * 0.07);
  const kgD = Math.floor(maxBarra + 0.5);

  if (modalidade === "rali" || modalidade === "offroad") {
    return { d: kgD, t: 0, pctD: 100, pctT: 0, mode: "rally" };
  }

  const baseTracao = { FWD: 0.0, AWD: 0.25, RWD: 0.60 }[tracao] ?? 0.45;
  const cvTon = (Math.max(potencia, 0) / Math.max(peso, 400)) * 1000.0;
  const bonusPot = Math.max(0, Math.min(0.25, ((cvTon - 200) / 500) * 0.25));
  const bonusDist = Math.max(0, Math.min(0.15, ((48 - distDiant) / 10) * 0.15));
  const risco = Math.max(0, Math.min(1.0, baseTracao + bonusPot + bonusDist));

  let pctT = 0.10 + risco * 0.15;
  if (preset === "velocidade") pctT = risco * 0.15;
  else if (preset === "curva") pctT = 0.30 + risco * 0.25;

  const kgT = Math.floor(maxBarra * pctT + 0.5);
  return { d: kgD, t: kgT, pctD: 100, pctT: Math.round(pctT * 100), mode: preset };
}

function calcularSetupDemo(input) {
  const { peso, potencia, distDiant, tracao, modalidade, preset } = input;
  const distTraseira = 100 - distDiant;
  const ehRally = modalidade === "rali" || modalidade === "offroad";

  // 1. Pneus (bar & PSI)
  let pneuD = 1.9, pneuT = 1.9;
  if (ehRally) { pneuD = 1.6; pneuT = 1.6; }
  else if (modalidade === "drag") { pneuD = 2.3; pneuT = 1.1; }
  else if (modalidade === "drift") { pneuD = 1.9; pneuT = 2.35; }

  const psiD = (pneuD * 14.5038).toFixed(1);
  const psiT = (pneuT * 14.5038).toFixed(1);

  // 2. Alinhamento
  const alin = ALINHAMENTOS[modalidade] || ALINHAMENTOS.estrada;

  // 3. Barras Estabilizadoras (ARB)
  const arbD = (1.0 + (distDiant / 100.0) * 64.0).toFixed(1);
  const arbT = (1.0 + (distTraseira / 100.0) * 64.0).toFixed(1);

  // 4. Aerodinâmica (v1.3: Dianteira 100% + Traseira inteligente)
  const aero = calcularAero(peso, preset, potencia, tracao, modalidade, distDiant);

  return {
    pneuD: pneuD.toFixed(2),
    pneuT: pneuT.toFixed(2),
    psiD,
    psiT,
    alin,
    arbD,
    arbT,
    aero,
    ehRally,
  };
}

// =====================================================================
// Traduções PT / EN / ES
// =====================================================================
const I18N = {
  pt: {
    nav_demo: "Demo Interativa",
    nav_features: "Recursos",
    nav_guide: "Guia G Lateral",
    nav_download: "Download",
    nav_terms: "Termos",
    nav_cta: "Google Play",
    hero_badge: "Forza Horizon 6 • Compra Única na Google Play",
    hero_title_1: "Ajuste fino de corrida,",
    hero_title_2: "calculado em segundos.",
    hero_sub: "O SpecTune transforma peso, potência, distribuição e modalidade em setups completos para o Forza Horizon — com base de 702+ veículos, aerodinâmica por preset e garagem offline.",
    hero_cta_demo: "Testar Demo Interativa",
    hero_cta_play: "Baixar na Google Play",
    stat_cars: "Veículos na base",
    stat_modes: "Modalidades",
    stat_langs: "Idiomas no app",
    stat_sub: "Sem mensalidade",
    demo_tag: "Prévia ao vivo do motor SpecTune",
    demo_title: "Teste a Calculadora Interativa",
    demo_sub: "Escolha um dos 10 carros da demonstração (ou ajuste peso e potência) e veja o cálculo real de Pneus, Alinhamento, Barras e Aerodinâmica.",
    demo_step1: "Dados do Veículo (Demo: 10 de 702+ carros)",
    lbl_car: "Selecionar Veículo de Demonstração",
    lbl_weight: "Peso (kg)",
    lbl_power: "Potência (CV)",
    lbl_dist: "Dist. Diant. (%)",
    lbl_mode: "Modalidade",
    lbl_drive: "Tração",
    lbl_tires: "Pneus",
    lbl_susp: "Suspensão",
    lbl_brakes: "Freios",
    lbl_aero_kit: "Kit Aerodinâmico",
    lbl_gearbox: "Tipo de Câmbio",
    lbl_gear_mode: "Perfil Câmbio",
    aero_fixed: "Kit de aerodinâmica fixo — sem ajuste disponível.",
    lbl_preset: "Preset de Aerodinâmica",
    preset_vel: "Velocidade",
    preset_eq: "Equilibrado",
    preset_cur: "Curva",
    btn_calc_demo: "⚡ Calcular Tunagem",
    demo_notice: "⚠️ Estes são valores de fábrica. No app e na demo você pode editar peso e potência conforme as peças equipadas no jogo!",
    badge_free: "Liberado na Demo",
    badge_pro: "App Completo",
    mod_tires: "1. 🛞 Pneus",
    mod_align: "2. 📐 Alinhamento",
    mod_arb: "3. ⚖️ Barras Estabilizadoras",
    mod_aero: "4. ✈️ Aerodinâmica (Downforce)",
    mod_springs: "5. ⚙️ Molas & Altura",
    mod_damping: "6. 📉 Amortecimento (Retorno/Comp.)",
    mod_gears: "7. 🚦 Câmbio (6 a 10 Marchas)",
    mod_diff: "8. 🎯 Diferencial & Freios",
    lock_msg: "Desbloqueie no app SpecTune na Google Play",
    demo_cta_text: "Curtiu a precisão? Na versão completa do SpecTune você libera todos os 702+ carros, os 10 módulos de tunagem, dicas do dev (Pro Players & Rally) e Garagem ilimitada.",
    feat_tag: "Por que escolher o SpecTune",
    feat_title: "Tudo o que você precisa para dominar a pista",
    feat_sub: "Desenvolvido com base em experiência real de pista no Forza Horizon, com interface Cyberpunk Racing de alto contraste.",
    guide_tag: "Amostra da aba Ajuda do App",
    guide_title: "Diagnóstico de Aceleração G Lateral & Engine Swaps",
    guide_sub: "Teste a referência de curva do seu carro por Classe e confira alguns dos combos de motor presentes no guia oficial do SpecTune.",
    diag_title: "📊 Verificador Rápido de G Lateral",
    diag_class: "Classe do carro",
    diag_g: "Seu G Lateral atual (curva rápida)",
    diag_ok: "✅ Dentro da faixa ideal para a Classe {c}! O equilíbrio aerodinâmico e de pneus está pronto para pista.",
    diag_low: "⚠️ Abaixo da referência da Classe {c} ({min}G – {max}G). Priorize compostos de pneu mais aderentes, alívio de peso ou aumente o downforce no preset Curva.",
    diag_high: "🔥 Acima da média da Classe {c}! Excelente grip em curva — se faltar velocidade final nas retas, você pode reduzir um pouco a asa traseira.",
    dl_title: "Leve o SpecTune completo para sua garagem.",
    dl_sub: "Pagamento único na Google Play Store. Sem assinaturas, sem anúncios, 100% offline e zero coleta de dados pessoais.",
  },
  en: {
    nav_demo: "Interactive Demo",
    nav_features: "Features",
    nav_guide: "Lateral G Guide",
    nav_download: "Download",
    nav_terms: "Terms",
    nav_cta: "Google Play",
    hero_badge: "Forza Horizon 6 • One-Time Purchase on Google Play",
    hero_title_1: "Race-ready tuning,",
    hero_title_2: "calculated in seconds.",
    hero_sub: "SpecTune turns weight, horsepower, weight distribution, and discipline into complete Forza Horizon setups — with 702+ cars, smart aero presets, and an offline garage.",
    hero_cta_demo: "Try Interactive Demo",
    hero_cta_play: "Get it on Google Play",
    stat_cars: "Vehicles in DB",
    stat_modes: "Disciplines",
    stat_langs: "App Languages",
    stat_sub: "No subscription",
    demo_tag: "Live SpecTune engine preview",
    demo_title: "Try the Interactive Calculator",
    demo_sub: "Pick one of 10 showcase cars (or enter your upgraded weight & HP) and inspect real Tires, Alignment, ARBs, and Aerodynamics calculations.",
    demo_step1: "Vehicle Data (Demo: 10 of 702+ cars)",
    lbl_car: "Select Demo Vehicle",
    lbl_weight: "Weight (kg)",
    lbl_power: "Power (HP)",
    lbl_dist: "Front Dist. (%)",
    lbl_mode: "Discipline",
    lbl_drive: "Drivetrain",
    lbl_tires: "Tires",
    lbl_susp: "Suspension",
    lbl_brakes: "Brakes",
    lbl_aero_kit: "Aero Kit",
    lbl_gearbox: "Gearbox",
    lbl_gear_mode: "Gearing Profile",
    aero_fixed: "Fixed aero kit — no adjustment available.",
    lbl_preset: "Aerodynamics Preset",
    preset_vel: "Speed",
    preset_eq: "Balanced",
    preset_cur: "Cornering",
    btn_calc_demo: "⚡ Calculate Tune",
    demo_notice: "⚠️ Stock factory specs shown. Edit weight and horsepower to match your equipped upgrades in-game!",
    badge_free: "Unlocked in Demo",
    badge_pro: "Full App",
    mod_tires: "1. 🛞 Tires",
    mod_align: "2. 📐 Alignment",
    mod_arb: "3. ⚖️ Anti-Roll Bars",
    mod_aero: "4. ✈️ Aerodynamics (Downforce)",
    mod_springs: "5. ⚙️ Springs & Ride Height",
    mod_damping: "6. 📉 Damping (Rebound/Bump)",
    mod_gears: "7. 🚦 Gearing (6 to 10 Speeds)",
    mod_diff: "8. 🎯 Differential & Brakes",
    lock_msg: "Unlock in the full SpecTune app on Google Play",
    demo_cta_text: "Like the precision? The full SpecTune app unlocks all 702+ cars, all 10 tuning modules, dev tips (Pro Players & Rally), and an unlimited offline Garage.",
    feat_tag: "Why SpecTune",
    feat_title: "Everything you need to dominate every corner",
    feat_sub: "Built from real Forza Horizon track experience with a high-contrast Cyberpunk Racing interface.",
    guide_tag: "Preview from the in-app Help tab",
    guide_title: "Lateral G Diagnostic & Engine Swaps Guide",
    guide_sub: "Check your car's cornering Lateral G benchmark by Class and preview top engine swap combos included in SpecTune.",
    diag_title: "📊 Quick Lateral G Checker",
    diag_class: "Car Class",
    diag_g: "Current Lateral G (high-speed)",
    diag_ok: "✅ Right inside the target range for Class {c}! Your aero and tire grip balance is track-ready.",
    diag_low: "⚠️ Below Class {c} target ({min}G – {max}G). Upgrade tire compound, reduce weight, or switch Aero Preset to Cornering.",
    diag_high: "🔥 Above Class {c} average! Great cornering grip — if you lack straight-line top speed, trim rear wing slightly.",
    dl_title: "Take the full SpecTune into your garage.",
    dl_sub: "One-time purchase on Google Play. No subscriptions, no ads, 100% offline, and zero personal data collection.",
  },
  es: {
    nav_demo: "Demo Interactiva",
    nav_features: "Funciones",
    nav_guide: "Guía G Lateral",
    nav_download: "Descargar",
    nav_terms: "Términos",
    nav_cta: "Google Play",
    hero_badge: "Forza Horizon 6 • Compra Única en Google Play",
    hero_title_1: "Ajuste fino de carrera,",
    hero_title_2: "calculado en segundos.",
    hero_sub: "SpecTune convierte peso, potencia, distribución y modalidad en setups completos para Forza Horizon — con más de 702 vehículos, aerodinámica por preset y garaje offline.",
    hero_cta_demo: "Probar Demo Interactiva",
    hero_cta_play: "Descargar en Google Play",
    stat_cars: "Vehículos en base",
    stat_modes: "Modalidades",
    stat_langs: "Idiomas en la app",
    stat_sub: "Sin suscripción",
    demo_tag: "Vista previa en vivo del motor SpecTune",
    demo_title: "Prueba la Calculadora Interactiva",
    demo_sub: "Elige uno de los 10 autos de demostración (o edita peso y potencia) y mira el cálculo real de Neumáticos, Alineación, Barras y Aerodinámica.",
    demo_step1: "Datos del Vehículo (Demo: 10 de 702+ autos)",
    lbl_car: "Seleccionar Vehículo de Demostración",
    lbl_weight: "Peso (kg)",
    lbl_power: "Potencia (CV)",
    lbl_dist: "Dist. Del. (%)",
    lbl_mode: "Modalidad",
    lbl_drive: "Tracción",
    lbl_tires: "Neumáticos",
    lbl_susp: "Suspensión",
    lbl_brakes: "Frenos",
    lbl_aero_kit: "Kit Aerodinámico",
    lbl_gearbox: "Tipo de Caja",
    lbl_gear_mode: "Perfil de Caja",
    aero_fixed: "Kit aerodinámico fijo — sin ajuste disponible.",
    lbl_preset: "Preset de Aerodinámica",
    preset_vel: "Velocidad",
    preset_eq: "Equilibrado",
    preset_cur: "Curva",
    btn_calc_demo: "⚡ Calcular Tunaje",
    demo_notice: "⚠️ Valores de fábrica. ¡Edita el peso y la potencia según las piezas equipadas en tu auto!",
    badge_free: "Libre en Demo",
    badge_pro: "App Completa",
    mod_tires: "1. 🛞 Neumáticos",
    mod_align: "2. 📐 Alineación",
    mod_arb: "3. ⚖️ Barras Estabilizadoras",
    mod_aero: "4. ✈️ Aerodinámica (Downforce)",
    mod_springs: "5. ⚙️ Muelles y Altura",
    mod_damping: "6. 📉 Amortiguación (Rebote/Comp.)",
    mod_gears: "7. 🚦 Caja (6 a 10 Marchas)",
    mod_diff: "8. 🎯 Diferencial y Frenos",
    lock_msg: "Desbloquea en la app SpecTune en Google Play",
    demo_cta_text: "¿Te gustó la precisión? La app completa desbloquea los 702+ autos, los 10 módulos de tunaje, consejos Pro y Garaje ilimitado.",
    feat_tag: "Por qué SpecTune",
    feat_title: "Todo lo que necesitas para dominar la pista",
    feat_sub: "Creado a partir de experiencia real en Forza Horizon con interfaz Cyberpunk Racing de alto contraste.",
    guide_tag: "Muestra de la pestaña Ayuda",
    guide_title: "Diagnóstico de G Lateral y Engine Swaps",
    guide_sub: "Verifica la referencia de curva de tu auto por Clase y explora los mejores swaps incluidos en la guía oficial de SpecTune.",
    diag_title: "📊 Verificador Rápido de G Lateral",
    diag_class: "Clase del auto",
    diag_g: "Tu G Lateral actual (curva rápida)",
    diag_ok: "✅ ¡Dentro del rango ideal para Clase {c}! El equilibrio aerodinámico y de agarre está listo para pista.",
    diag_low: "⚠️ Por debajo de la referencia de Clase {c} ({min}G – {max}G). Mejora neumáticos, reduce peso o sube el preset de Aerodinámica a Curva.",
    diag_high: "🔥 ¡Por encima del promedio de Clase {c}! Gran agarre en curva — si falta velocidad punta, reduce un poco el alerón trasero.",
    dl_title: "Lleva el SpecTune completo a tu garaje.",
    dl_sub: "Compra única en Google Play Store. Sin suscripciones, sin anuncios, 100% offline y cero recolección de datos personales.",
  },
  fr: {
    nav_demo: "Démo Interactive",
    nav_features: "Fonctions",
    nav_guide: "Guide G Latéral",
    nav_download: "Télécharger",
    nav_terms: "Conditions",
    nav_cta: "Google Play",
    hero_badge: "Forza Horizon 6 • Achat Unique sur Google Play",
    hero_title_1: "Réglages de course,",
    hero_title_2: "calculés en quelques secondes.",
    hero_sub: "SpecTune transforme le poids, la puissance, la répartition et la discipline en setups complets pour Forza Horizon — avec plus de 702 véhicules, l'appui aéro par préréglage et un garage hors ligne.",
    hero_cta_demo: "Tester la Démo Interactive",
    hero_cta_play: "Télécharger sur Google Play",
    stat_cars: "Véhicules en base",
    stat_modes: "Disciplines",
    stat_langs: "Langues dans l'app",
    stat_sub: "Sans abonnement",
    demo_tag: "Aperçu en direct du moteur SpecTune",
    demo_title: "Testez la Calculatrice Interactive",
    demo_sub: "Choisissez l'une des 10 voitures de démonstration (ou ajustez le poids et la puissance) et voyez le calcul réel des Pneus, Alignement, Barres et Aérodynamique.",
    demo_step1: "Données du Véhicule (Démo : 10 sur 702+)",
    lbl_car: "Sélectionner un Véhicule de Démo",
    lbl_weight: "Poids (kg)",
    lbl_power: "Puissance (CH)",
    lbl_dist: "Rép. Avant (%)",
    lbl_mode: "Discipline",
    lbl_drive: "Transmission",
    lbl_tires: "Pneus",
    lbl_susp: "Suspension",
    lbl_brakes: "Freins",
    lbl_aero_kit: "Kit Aérodynamique",
    lbl_gearbox: "Boîte de Vitesses",
    lbl_gear_mode: "Profil de Boîte",
    aero_fixed: "Kit aérodynamique fixe — aucun réglage disponible.",
    lbl_preset: "Préréglage Aérodynamique",
    preset_vel: "Vitesse",
    preset_eq: "Équilibré",
    preset_cur: "Virage",
    btn_calc_demo: "⚡ Calculer le Réglage",
    demo_notice: "⚠️ Valeurs d'origine. Modifiez le poids et la puissance selon les pièces équipées dans le jeu !",
    badge_free: "Inclus dans la Démo",
    badge_pro: "App Complète",
    mod_tires: "1. 🛞 Pneus",
    mod_align: "2. 📐 Alignement",
    mod_arb: "3. ⚖️ Barres Antiroulis",
    mod_aero: "4. ✈️ Aérodynamique (Appui)",
    mod_springs: "5. ⚙️ Ressorts & Hauteur",
    mod_damping: "6. 📉 Amortissement (Détente/Comp.)",
    mod_gears: "7. 🚦 Boîte (6 à 10 Rapports)",
    mod_diff: "8. 🎯 Différentiel & Freins",
    lock_msg: "Débloquez dans l'app SpecTune sur Google Play",
    demo_cta_text: "Vous aimez la précision ? La version complète débloque les 702+ voitures, les 10 modules de réglage, les astuces Pro et un Garage illimité.",
    feat_tag: "Pourquoi choisir SpecTune",
    feat_title: "Tout ce qu'il faut pour dominer la piste",
    feat_sub: "Conçu à partir d'une vraie expérience sur piste dans Forza Horizon, avec une interface Cyberpunk Racing à fort contraste.",
    guide_tag: "Aperçu de l'onglet Aide de l'App",
    guide_title: "Diagnostic d'Accélération G Latérale & Engine Swaps",
    guide_sub: "Vérifiez la référence de virage de votre voiture par Classe et découvrez les meilleurs swaps moteur du guide officiel SpecTune.",
    diag_title: "📊 Vérificateur Rapide de G Latéral",
    diag_class: "Classe de la voiture",
    diag_g: "Votre G Latéral actuel (virage rapide)",
    diag_ok: "✅ Dans la plage idéale pour la Classe {c} ! L'équilibre aéro et l'adhérence sont prêts pour la piste.",
    diag_low: "⚠️ Sous la référence de la Classe {c} ({min}G – {max}G). Améliorez les pneus, allégez la voiture ou passez l'Aéro sur Virage.",
    diag_high: "🔥 Au-dessus de la moyenne de la Classe {c} ! Excellent grip — s'il manque de vitesse de pointe, réduisez un peu l'aileron arrière.",
    dl_title: "Emportez le SpecTune complet dans votre garage.",
    dl_sub: "Achat unique sur Google Play Store. Sans abonnement, sans publicité, 100% hors ligne et zéro collecte de données personnelles.",
  },
  it: {
    nav_demo: "Demo Interattiva",
    nav_features: "Funzioni",
    nav_guide: "Guida G Laterale",
    nav_download: "Download",
    nav_terms: "Termini",
    nav_cta: "Google Play",
    hero_badge: "Forza Horizon 6 • Acquisto Unico su Google Play",
    hero_title_1: "Assetto da gara,",
    hero_title_2: "calcolato in pochi secondi.",
    hero_sub: "SpecTune trasforma peso, potenza, distribuzione e disciplina in setup completi per Forza Horizon — con oltre 702 veicoli, aerodinamica a preset e garage offline.",
    hero_cta_demo: "Prova la Demo Interattiva",
    hero_cta_play: "Scarica su Google Play",
    stat_cars: "Veicoli nel DB",
    stat_modes: "Discipline",
    stat_langs: "Lingue nell'app",
    stat_sub: "Senza abbonamento",
    demo_tag: "Anteprima live del motore SpecTune",
    demo_title: "Prova la Calcolatrice Interattiva",
    demo_sub: "Scegli una delle 10 auto dimostrative (o modifica peso e potenza) e guarda il calcolo reale di Gomme, Allineamento, Barre e Aerodinamica.",
    demo_step1: "Dati del Veicolo (Demo: 10 di 702+)",
    lbl_car: "Seleziona Veicolo Demo",
    lbl_weight: "Peso (kg)",
    lbl_power: "Potenza (CV)",
    lbl_dist: "Dist. Ant. (%)",
    lbl_mode: "Disciplina",
    lbl_drive: "Trazione",
    lbl_tires: "Gomme",
    lbl_susp: "Sospensioni",
    lbl_brakes: "Freni",
    lbl_aero_kit: "Kit Aerodinamico",
    lbl_gearbox: "Tipo di Cambio",
    lbl_gear_mode: "Profilo Cambio",
    aero_fixed: "Kit aerodinamico fisso — nessuna regolazione disponibile.",
    lbl_preset: "Preset Aerodinamica",
    preset_vel: "Velocità",
    preset_eq: "Equilibrato",
    preset_cur: "Curva",
    btn_calc_demo: "⚡ Calcola Assetto",
    demo_notice: "⚠️ Valori di fabbrica. Modifica peso e potenza in base ai componenti montati in gioco!",
    badge_free: "Incluso nella Demo",
    badge_pro: "App Completa",
    mod_tires: "1. 🛞 Gomme",
    mod_align: "2. 📐 Allineamento",
    mod_arb: "3. ⚖️ Barre Antirollio",
    mod_aero: "4. ✈️ Aerodinamica (Downforce)",
    mod_springs: "5. ⚙️ Molle & Altezza",
    mod_damping: "6. 📉 Ammortizzazione (Est./Comp.)",
    mod_gears: "7. 🚦 Cambio (6 a 10 Marce)",
    mod_diff: "8. 🎯 Differenziale & Freni",
    lock_msg: "Sblocca nell'app SpecTune su Google Play",
    demo_cta_text: "Ti piace la precisione? La versione completa sblocca tutte le 702+ auto, i 10 moduli di assetto, consigli Pro e Garage illimitato.",
    feat_tag: "Perché scegliere SpecTune",
    feat_title: "Tutto ciò che serve per dominare la pista",
    feat_sub: "Sviluppato dall'esperienza reale in pista su Forza Horizon, con interfaccia Cyberpunk Racing ad alto contrasto.",
    guide_tag: "Anteprima della scheda Aiuto",
    guide_title: "Diagnostica G Laterale & Engine Swaps",
    guide_sub: "Verifica il riferimento di curva della tua auto per Classe e scopri i migliori swap motore della guida ufficiale SpecTune.",
    diag_title: "📊 Verifica Rapida G Laterale",
    diag_class: "Classe dell'auto",
    diag_g: "Il tuo G Laterale attuale (curva veloce)",
    diag_ok: "✅ Nel range ideale per la Classe {c}! Equilibrio aerodinamico e grip pronti per la pista.",
    diag_low: "⚠️ Sotto il riferimento di Classe {c} ({min}G – {max}G). Migliora le gomme, riduci il peso o imposta l'Aero su Curva.",
    diag_high: "🔥 Sopra la media di Classe {c}! Ottimo grip in curva — se manca velocità massima, riduci leggermente l'ala posteriore.",
    dl_title: "Porta lo SpecTune completo nel tuo garage.",
    dl_sub: "Acquisto unico su Google Play Store. Nessun abbonamento, nessuna pubblicità, 100% offline e zero raccolta di dati personali.",
  },
  ja: {
    nav_demo: "デモ体験",
    nav_features: "機能",
    nav_guide: "横Gガイド",
    nav_download: "ダウンロード",
    nav_terms: "利用規約",
    nav_cta: "Google Play",
    hero_badge: "Forza Horizon 6 • Google Play 買い切りアプリ",
    hero_title_1: "レース仕様のセッティングを、",
    hero_title_2: "数秒で自動計算。",
    hero_sub: "SpecTuneは車重・馬力・前後重量配分・競技種目からForza Horizon用の完全なセッティングを算出。702車種以上のデータベース、プリセット空力、オフラインガレージを搭載。",
    hero_cta_demo: "インタラクティブデモを試す",
    hero_cta_play: "Google Playで入手",
    stat_cars: "収録車種",
    stat_modes: "競技種目",
    stat_langs: "対応言語",
    stat_sub: "買い切り・月額なし",
    demo_tag: "SpecTune計算エンジン ライブ体験",
    demo_title: "インタラクティブ計算ツールを試す",
    demo_sub: "デモ用10車種から選ぶ（または車重・馬力を編集する）だけで、タイヤ・アライメント・スタビライザー・空力のリアルな計算結果を確認できます。",
    demo_step1: "車両データ（デモ：702+車種中10車種）",
    lbl_car: "デモ車両を選択",
    lbl_weight: "車重 (kg)",
    lbl_power: "馬力 (PS)",
    lbl_dist: "フロント配分 (%)",
    lbl_mode: "競技種目",
    lbl_drive: "駆動方式",
    lbl_tires: "タイヤ",
    lbl_susp: "サスペンション",
    lbl_brakes: "ブレーキ",
    lbl_aero_kit: "エアロキット",
    lbl_gearbox: "トランスミッション",
    lbl_gear_mode: "ギアプロフィール",
    aero_fixed: "固定エアロキット — 調整不可。",
    lbl_preset: "エアロプリセット",
    preset_vel: "最高速",
    preset_eq: "バランス",
    preset_cur: "コーナー",
    btn_calc_demo: "⚡ セッティングを計算",
    demo_notice: "⚠️ 工場出荷時の数値です。ゲーム内で装着したパーツに合わせて車重・馬力を編集できます！",
    badge_free: "デモで公開中",
    badge_pro: "完全版アプリ",
    mod_tires: "1. 🛞 タイヤ空気圧",
    mod_align: "2. 📐 アライメント",
    mod_arb: "3. ⚖️ スタビライザー (ARB)",
    mod_aero: "4. ✈️ エアロダイナミクス",
    mod_springs: "5. ⚙️ スプリング＆車高",
    mod_damping: "6. 📉 ダンパー（リバウンド／バンプ）",
    mod_gears: "7. 🚦 ギア比（6〜10速）",
    mod_diff: "8. 🎯 デフ＆ブレーキ",
    lock_msg: "Google PlayのSpecTune完全版でアンロック",
    demo_cta_text: "精度を実感できましたか？完全版アプリでは702車種以上、全10項目の計算、プロ向けヒント、無制限ガレージがすべて使えます。",
    feat_tag: "SpecTuneが選ばれる理由",
    feat_title: "コースを制するために必要なすべてを",
    feat_sub: "Forza Horizonの実走経験をベースに、高コントラストなCyberpunk Racing UIで設計。",
    guide_tag: "アプリ内ヘルプタブの抜粋",
    guide_title: "横G（ラテラルG）診断＆エンジンスワップガイド",
    guide_sub: "クラス別の目標横Gを診断し、SpecTune公式ガイド収録のおすすめスワップ構成をチェック。",
    diag_title: "📊 横Gクイック診断",
    diag_class: "車両クラス",
    diag_g: "現在の横G（高速コーナー）",
    diag_ok: "✅ クラス{c}の理想レンジ内です！タイヤと空力のバランスは実戦仕様です。",
    diag_low: "⚠️ クラス{c}の基準（{min}G〜{max}G）を下回っています。タイヤ強化・軽量化、またはエアロを「コーナー」プリセットに上げてみてください。",
    diag_high: "🔥 クラス{c}平均以上の高いコーナリング性能！直線スピードが足りない場合はリアウイングを少し下げて調整できます。",
    dl_title: "完全版SpecTuneをあなたのガレージへ。",
    dl_sub: "Google Playストアでの買い切り購入。月額課金・広告なし、完全オフライン動作、個人情報収集ゼロ。",
  },
};

let currentLang = "pt";
let currentPreset = "equilibrado";

function t(key) {
  return (I18N[currentLang] && I18N[currentLang][key]) || I18N.pt[key] || key;
}

function applyTranslations() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (key) el.textContent = t(key);
  });
  updateLateralGDiag();
  runDemoCalculation();
}

function populateVehicles() {
  const sel = document.getElementById("demo-car");
  sel.innerHTML = "";
  DEMO_VEHICLES.forEach((v, idx) => {
    const opt = document.createElement("option");
    opt.value = idx;
    opt.textContent = `${v.name} (${v.cls} • ${v.drive})`;
    sel.appendChild(opt);
  });
  loadVehicle(0);
}

function loadVehicle(idx) {
  const v = DEMO_VEHICLES[idx] || DEMO_VEHICLES[0];
  document.getElementById("inp-weight").value = v.weight;
  document.getElementById("inp-power").value = v.power;
  document.getElementById("inp-dist").value = v.dist;
  document.getElementById("inp-drive").value = v.drive;
  runDemoCalculation();
}

function runDemoCalculation() {
  const carIdx = parseInt(document.getElementById("demo-car").value, 10) || 0;
  const car = DEMO_VEHICLES[carIdx];
  const peso = parseFloat(document.getElementById("inp-weight").value) || 1500;
  const potencia = parseFloat(document.getElementById("inp-power").value) || 500;
  const distDiant = Math.min(85, Math.max(15, parseFloat(document.getElementById("inp-dist").value) || 50));
  const tracao = document.getElementById("inp-drive").value;
  const modalidade = document.getElementById("inp-mode").value;
  const tireEl = document.getElementById("inp-tires");
  const tireLabel = tireEl ? tireEl.options[tireEl.selectedIndex].text : "";
  const aeroKit = document.getElementById("inp-aero-kit")?.value || "ajustavel";
  const suspEl = document.getElementById("inp-susp");
  const suspLabel = suspEl ? suspEl.options[suspEl.selectedIndex].text : "";

  const res = calcularSetupDemo({
    peso,
    potencia,
    distDiant,
    tracao,
    modalidade,
    preset: currentPreset,
  });

  // Header summary
  document.getElementById("res-car-name").textContent = `🏁 ${car.name}`;
  document.getElementById("res-car-meta").textContent = `${peso} kg  •  ${potencia} CV  •  ${distDiant}% F  •  ${tracao}  •  ${tireLabel}  •  ${suspLabel}`;

  // 1. Pneus
  document.getElementById("out-tire-f").textContent = `${res.pneuD} bar (${res.psiD} psi)`;
  document.getElementById("out-tire-r").textContent = `${res.pneuT} bar (${res.psiT} psi)`;

  // 2. Alinhamento
  document.getElementById("out-camber").textContent = `${res.alin.camb_d} / ${res.alin.camb_t}`;
  document.getElementById("out-toe").textContent = `${res.alin.toe_d} / ${res.alin.toe_t}`;
  document.getElementById("out-caster").textContent = res.alin.caster;

  // 3. ARBs
  document.getElementById("out-arb-f").textContent = res.arbD;
  document.getElementById("out-arb-r").textContent = res.arbT;
  const arbTip = document.getElementById("out-arb-tip");
  if (res.ehRally) {
    arbTip.textContent = "💡 Dica Rally do dev: Dianteira 15 | Traseira 35 (mais detalhes no app).";
  } else {
    arbTip.textContent = "💡 No app completo: inclui também a sugestão Pro Players (1 / 65).";
  }

  // 4. Aerodinâmica (Kit Ajustável vs Fixo)
  const aeroTip = document.getElementById("out-aero-tip");
  if (aeroKit === "original") {
    document.getElementById("out-aero-f").textContent = "—";
    document.getElementById("out-aero-r").textContent = "—";
    document.getElementById("bar-aero-f").style.width = "0%";
    document.getElementById("bar-aero-r").style.width = "0%";
    aeroTip.textContent = t("aero_fixed");
  } else {
    document.getElementById("out-aero-f").textContent = `${res.aero.d} kgf (100%)`;
    document.getElementById("out-aero-r").textContent = `${res.aero.t} kgf (${res.aero.pctT}%)`;
    document.getElementById("bar-aero-f").style.width = `${res.aero.pctD}%`;
    document.getElementById("bar-aero-r").style.width = `${Math.max(4, res.aero.pctT)}%`;

    if (res.ehRally) {
      aeroTip.textContent = "💡 Regra Rally/Off-road: frente 100% para cravar a entrada e traseira 0% (sem asa).";
    } else if (currentPreset === "velocidade") {
      aeroTip.textContent = `💡 Velocidade: frente 100% + traseira ${res.aero.pctT}% (se já bateu a G Lateral e está firme, pode zerar atrás).`;
    } else if (currentPreset === "curva") {
      aeroTip.textContent = `💡 Curva: frente 100% + traseira ${res.aero.pctT}% para segurar a traseira firme em curvas rápidas (${tracao}).`;
    } else {
      aeroTip.textContent = `💡 Equilibrado: frente 100% + traseira ${res.aero.pctT}% — janela meta 10–25% ajustada para ${tracao}.`;
    }
  }
}

function updateLateralGDiag() {
  const cls = document.getElementById("diag-class").value;
  const gVal = parseFloat(document.getElementById("diag-g").value);
  const box = document.getElementById("diag-output");
  const target = LATERAL_G_TARGETS[cls];

  if (isNaN(gVal) || !target) {
    box.textContent = "";
    return;
  }

  const [minH, maxH] = target.high;
  box.classList.remove("warn");

  if (gVal < minH - 0.03) {
    box.classList.add("warn");
    box.textContent = t("diag_low")
      .replace("{c}", cls)
      .replace("{min}", minH.toFixed(2))
      .replace("{max}", maxH.toFixed(2));
  } else if (gVal > maxH + 0.05) {
    box.textContent = t("diag_high").replace("{c}", cls);
  } else {
    box.textContent = t("diag_ok").replace("{c}", cls);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  populateVehicles();

  // Vehicle selector fills factory defaults; user clicks "Calcular Tunagem" to recalculate
  document.getElementById("demo-car").addEventListener("change", (e) => {
    const v = DEMO_VEHICLES[parseInt(e.target.value, 10)] || DEMO_VEHICLES[0];
    document.getElementById("inp-weight").value = v.weight;
    document.getElementById("inp-power").value = v.power;
    document.getElementById("inp-dist").value = v.dist;
    document.getElementById("inp-drive").value = v.drive;
  });

  // Toggle Aero Preset visibility when Kit Aerodinâmico is Original (Fixo)
  const aeroKitEl = document.getElementById("inp-aero-kit");
  const aeroPresetGroup = document.getElementById("aero-preset-group");
  if (aeroKitEl && aeroPresetGroup) {
    const syncAeroKitUI = () => {
      const isFixed = aeroKitEl.value === "original";
      aeroPresetGroup.style.opacity = isFixed ? "0.45" : "1";
      aeroPresetGroup.style.pointerEvents = isFixed ? "none" : "auto";
    };
    aeroKitEl.addEventListener("change", syncAeroKitUI);
    syncAeroKitUI();
  }

  // Preset buttons select preset (applied when user clicks Calcular Tunagem)
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentPreset = btn.getAttribute("data-preset");
    });
  });

  // Explicit Calculate button with tactile flash feedback
  const btnCalc = document.getElementById("btn-calc-demo");
  if (btnCalc) {
    btnCalc.addEventListener("click", () => {
      runDemoCalculation();
      const summary = document.querySelector(".result-summary");
      if (summary) {
        summary.classList.remove("calc-flash");
        void summary.offsetWidth;
        summary.classList.add("calc-flash");
        if (window.innerWidth <= 980) {
          summary.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }
    });
  }

  // Lateral G diagnostic listeners
  document.getElementById("diag-class").addEventListener("change", updateLateralGDiag);
  document.getElementById("diag-g").addEventListener("input", updateLateralGDiag);
  updateLateralGDiag();

  // Language switcher
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".lang-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentLang = btn.getAttribute("data-lang");
      applyTranslations();
    });
  });
});
