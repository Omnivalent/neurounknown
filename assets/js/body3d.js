// NeuroUnknown 3D viewer, version 4.0: the whole body in regions and systems, take-apart mode (every part can be moved aside),
// and "look inside" modes for the organs. Extends the viewer class of brain3d.js.
import * as THREE from 'three';
import { installClinic } from './clinic4.js?v=55';
import { installPlay } from './play3d.js?v=420';

const HEART = { heart: 1, heart_valves: 1, papillary_muscles: 1, conduction_system: 1 };
const GONE_WM = { frontal: 1, parietal: 1, temporal: 1, occipital: 1, limbic: 1, insula: 1 };
const CORTEX = GONE_WM;
// what each organ needs around it; mode: which meshes, how opaque, what is cut. Rules are read in order, the first match counts:
// [test, opacity, colour or null, cut by the plane?]
const M = s => { const k = s.indexOf('|'), id = k < 0 ? s : s.slice(0, k), r = k >= 0 && new RegExp(s.slice(k + 1)); return m => m.userData.id === id && (!r || r.test(m.userData.bn || '')); };
const any = l => { const t = l.split(' + ').map(M); return m => t.some(f => f(m)); };
const oneL = f => m => m.userData.side === 'L' && f(m);
const wall = m => m.userData.id === 'heart' && (m.userData.mat === 'myo' || m.userData.mat === 'atrium');
const cor = m => m.userData.id === 'heart' && (m.userData.mat === 'cor' || m.userData.mat === 'cvein');
const arch = any('aortic_arch');
const J = m => m.userData.x4 === 'joints';
const SEG = ['#8d6e97', '#c77f5c', '#d9a55b', '#7f9c6a', '#5f93a8', '#6f7fb8', '#a9667c', '#b9b06a'];
const LIV = 'hepatic_artery + portal_vein + hepatic_veins + bile_ducts + liver|Gallbladder';
export const DIVES = {
  // v4.15 one real knee with its own bones, outlined on MRI
  knee: { need: 1, joints: 1, modes: {
    joint: { pad: -10, view: [0.55, 0.12, -1], tags: ['Patellar ligament', 'Kneecap (patella)', 'Medial collateral ligament', 'Medial meniscus', 'Cartilage of the femur', 'Iliotibial tract', 'Fat pad below the kneecap'], rules: [[J, 1]] },
    ligaments: { pad: -6, view: [0.4, 0.15, -1], tags: ['Anterior cruciate ligament', 'Posterior cruciate ligament', 'Medial collateral ligament', 'Lateral collateral ligament', 'Patellar ligament'], rules: [[any('cruciate_ligaments + collateral_ligaments + patellar_ligament'), 1], [any('menisci'), 0.5], [any('k_femur + k_tibia + k_fibula + k_patella'), 0.2]] },
    menisci: { pad: 14, view: [0.1, 1, -0.55], box: 'menisci + k_tibia', tags: ['Medial meniscus', 'Lateral meniscus', 'Anterior cruciate ligament', 'Posterior cruciate ligament', 'Cartilage of the tibia, inner side', 'Cartilage of the tibia, outer side'], rules: [[any('menisci + cruciate_ligaments + collateral_ligaments + k_tibia + k_fibula + knee_cartilage|tibia'), 1]] },
    cartilage: { pad: -10, view: [0.45, 0.1, -1], tags: ['Cartilage of the femur', 'Cartilage of the tibia, inner side', 'Cartilage of the tibia, outer side', 'Cartilage of the patella'], rules: [[any('knee_cartilage'), 1], [any('menisci'), 0.45], [any('k_femur + k_tibia + k_fibula + k_patella'), 0.2]] },
    half: { pad: -10, cut: 'side', view: [1, 0.06, -0.12], tags: ['Kneecap (patella)', 'Patellar ligament', 'Fat pad below the kneecap', 'Cartilage of the femur', 'Posterior cruciate ligament', 'Thigh bone (femur)', 'Shin bone (tibia)'], rules: [[J, 1, null, 1]] },
    back: { pad: -10, view: [-0.25, 0.12, 1], tags: ['Popliteal artery', 'Popliteal vein', 'Tibial nerve', 'Common fibular nerve', 'Tendon of biceps femoris', 'Tendon of semitendinosus'], rules: [[J, 1]] } } },
  // v4.15 a woman's pelvis, complete and in its true size (the model itself is a man)
  uterus: { need: 1, female: 1, modes: {
    whole: { view: [0.35, 0.45, -1], tags: ['Fundus of the uterus', 'Ovary', 'Ampulla of the uterine tube', 'Urinary bladder', 'Sigmoid colon'], rules: [[any('f_iliac_veins'), 0], [any('f_large_bowel|^Sig'), 0.3], [any('uterus + uterine_tubes + ovary + f_bladder + f_large_bowel + f_ureter'), 1], [any('f_hip_bone + f_sacrum'), 0.35]] },
    half: { cut: 'side', view: [1, 0.08, -0.12], tags: ['Fundus of the uterus', 'Cervix', 'Urinary bladder', 'Rectum', 'Sacrum'], rules: [[any('f_iliac_veins + f_ureter'), 0], [any('uterus + f_bladder + f_large_bowel + f_hip_bone + f_sacrum'), 1, null, 1], [any('uterine_tubes + ovary'), 1, null, 1]] },
    parts: { box: 'uterus + uterine_tubes + ovary', view: [0.1, 0.35, -1], tags: ['Fundus of the uterus', 'Body of the uterus', 'Isthmus of the uterus', 'Cervix', 'Isthmus of the uterine tube', 'Ampulla of the uterine tube', 'Infundibulum of the uterine tube', 'Fimbriae of the uterine tube', 'Ovary'], rules: [[any('uterus + uterine_tubes + ovary'), 1]] },
    blood: { view: [0.2, 0.4, -1], tags: ['Uterine artery', 'Uterine vein', 'Internal iliac vein', 'Common iliac vein', 'Ureter'], rules: [[any('f_iliac_veins + f_ureter'), 1], [any('uterus + uterine_tubes + ovary'), 0.45], [any('f_sacrum + f_hip_bone'), 0.14]] } } },
  breast_gland: { need: 1, female: 1, chest: 1, modes: {
    whole: { view: [-0.45, 0.15, -1], tags: ['Lobes of the breast gland', 'Nipple (deep part)', ['Pectoralis major', 'muscles_chest|^Pectoralis major']], rules: [[any('breast_gland'), 1], [oneL(any('muscles_chest|^Pectoralis major')), 1], [any('ribs + sternum + clavicle + costal_cartilages'), 1]] },
    ducts: { view: [-0.7, 0.1, -1], tags: ['Milk ducts', 'Nipple (deep part)', 'Lobes of the breast gland'], rules: [[any('breast_gland|^Lobes'), 0.18], [any('breast_gland'), 1], [any('ribs + sternum + costal_cartilages'), 0.25]] } } },
  heart: { need: 1, modes: {
    whole: [[wall, 1], [cor, 1], [any('great_vessels'), 1], [arch, 1]],
    half: { cut: 'heart', tags: [['Right atrium', '@ra'], ['Left atrium', '@la'], ['Right ventricle', '@rv'], ['Left ventricle', '@lv'], ['Tricuspid valve', '@tv'], ['Mitral valve', '@mv'], 'Interventricular septum'], rules: [[wall, 1, null, 1], [any('heart_valves + papillary_muscles'), 1, null, 1], [cor, 1, null, 1], [any('great_vessels'), 1, null, 1]] },
    flow: { flow: 1, tags: [['Superior vena cava', 'great_vessels|^Superior', 1], ['Inferior vena cava', 'great_vessels|^Inferior', 1], ['Right atrium', '@ra', 2], ['Right ventricle', '@rv', 3], ['Pulmonary trunk', '@pt', 4], ['Pulmonary veins', 'great_vessels|^Pulmonary veins', 5], ['Left atrium', '@la', 6], ['Left ventricle', '@lv', 7], ['Aorta', 'aortic_arch', 8]], rules: [[wall, 0.13], [any('heart_valves'), 0.9], [any('great_vessels'), 0.24], [arch, 0.22]] },
    valves: { tags: ['Tricuspid valve', 'Mitral valve', 'Pulmonary valve', 'Aortic valve', 'Anterior papillary muscle (right ventricle)', 'Anterolateral papillary muscle (left ventricle)', 'Posteromedial papillary muscle (left ventricle)', 'Tendinous cords of the mitral valve'], rules: [[any('heart_valves + papillary_muscles'), 1], [wall, 0.07]] },
    coronary: { tags: ['Left coronary artery', 'Left anterior descending artery', 'Circumflex branch', 'Right coronary artery', 'Posterior descending artery', 'Diagonal branches', 'Left marginal branch', 'Marginal branch of the right coronary artery', 'Great cardiac vein', 'Middle cardiac vein', 'Small cardiac vein', 'Coronary sinus'], rules: [[cor, 1], [wall, 0.2], [any('great_vessels'), 0.12], [arch, 0.2]] },
    ...Object.fromEntries(['plax', 'a4c', 'subcostal', 'suprasternal'].map(w => ['echo_' + w, { cut: 'echo', win: w, tags: [['Right atrium', '@ra'], ['Left atrium', '@la'], ['Right ventricle', '@rv'], ['Left ventricle', '@lv'], ['Mitral valve', '@mv'], ['Tricuspid valve', '@tv'], ['Aortic valve', '@av'], ['Aorta', 'aortic_arch'], ['Pulmonary artery', '@pa']], rules: [[wall, 1, null, 1], [any('heart_valves + papillary_muscles'), 1, null, 1], [cor, 1, null, 1], [any('great_vessels'), 1, null, 1], [arch, 1, null, 1], [any('ribs + sternum + costal_cartilages + clavicle'), 0.13]] }])),
    conduction: { beat: 'cond', tags: ['Sinus node', 'Atrioventricular node', 'Bundle of His', 'Left bundle branch', 'Right bundle branch', 'Purkinje fibres of the left ventricle', 'Purkinje fibres of the right ventricle'], rules: [[any('conduction_system'), 1], [wall, 0.12], [any('great_vessels|vena cava'), 0.16]] } } },
  liver: { need: 1, modes: {
    whole: [[any('liver'), 1]],
    segments: { tags: ['Liver segment I (caudate lobe)', 'Liver segment II', 'Liver segment III', 'Liver segment IV (quadrate lobe and above)', 'Liver segment V', 'Liver segment VI', 'Liver segment VII', 'Liver segment VIII'], seg: 'liver_segments', gap: 0.16, rules: [[any('liver_segments'), 1]] },
    blood: { tags: ['Portal vein', ['Hepatic artery', 'hepatic_artery|^Proper'], 'Right hepatic vein', 'Middle hepatic vein', 'Left hepatic vein', 'Common hepatic duct and bile duct', 'Gallbladder'], rules: [[any(LIV), 1], [any('liver'), 0.13]] } } },
  pancreas: { need: 1, modes: {
    whole: [[any('pancreas'), 1]],
    segments: { tags: ['Head of the pancreas with uncinate process', 'Neck of the pancreas', 'Body of the pancreas', 'Tail of the pancreas'], seg: 'pancreas_parts', gap: 0.12, rules: [[any('pancreas_parts + pancreatic_duct'), 1]] },
    half: { cut: 'duct', tags: ['Pancreatic duct', 'Common hepatic duct and bile duct'], rules: [[any('pancreas_parts'), 1, null, 1], [any('pancreatic_duct + bile_ducts|Common'), 1]] },
    blood: { tags: [['Coeliac trunk', 'coeliac_trunk'], 'Common hepatic artery', 'Gastroduodenal artery', 'Superior pancreaticoduodenal arteries', 'Inferior pancreaticoduodenal arteries', 'Splenic artery', 'Arteries of the body and tail of the pancreas', ['Superior mesenteric artery', 'superior_mesenteric_artery|^$'], 'Pancreatic duct'], rules: [[any('pancreas'), 0.22], [any('pancreatic_arteries + splenic_artery + pancreatic_duct + superior_mesenteric_artery|^$ + coeliac_trunk + hepatic_artery|^Common'), 1]] } } },
  kidney: { need: 1, side: 'L', modes: {
    whole: [[any('kidney + renal_artery + inferior_vena_cava|^Renal'), 1], [any('abdominal_aorta + inferior_vena_cava|^Inferior vena'), 0.22]],
    half: { cut: 'front', tags: ['Renal cortex', 'Renal pyramids (medulla)', 'Renal columns', 'Renal papillae', 'Renal pelvis and sinus', ['Renal artery', 'renal_artery|^Branches'], 'Renal vein'], rules: [[oneL(any('kidney_inside')), 1, null, 1], [oneL(any('renal_artery|^(Branches|$) + inferior_vena_cava|^Renal')), 1]] },
    blood: { tags: [['Renal artery', 'renal_artery|^Branches'], 'Segmental arteries of the kidney', 'Renal vein', ['Aorta', 'abdominal_aorta'], ['Inferior vena cava', 'inferior_vena_cava|^Inferior vena']], rules: [[any('kidney'), 0.16], [any('kidney_inside|pyramids'), 0.3], [any('renal_artery + inferior_vena_cava|^(Renal|Inferior vena) + abdominal_aorta'), 1]] } } },
  lung: { need: 1, modes: {
    whole: [[any('lung + airways'), 1]],
    segments: { tags: ['Right lung: upper lobe', 'Right lung: middle lobe', 'Right lung: lower lobe', 'Left lung: upper lobe', 'Left lung: lower lobe'], seg: 'lung', gap: 0.14, rules: [[any('lung + airways'), 1]] },
    airways: { tags: ['Trachea', 'Carina and main bronchi', 'Lobar and segmental bronchi'], rules: [[any('airways'), 1], [any('lung'), 0.1]] },
    blood: { tags: ['Pulmonary trunk', 'Right pulmonary artery', 'Left pulmonary artery', 'Pulmonary veins', 'Branches of the pulmonary artery', 'Branches of the pulmonary veins'], rules: [[any('pulmonary_vessels + great_vessels|ulmonary'), 1], [any('airways'), 0.35], [any('lung'), 0.08], [wall, 0.25]] } } },
  stomach: { need: 1, modes: { whole: [[any('stomach'), 1]], blood: { tags: [['Coeliac trunk', 'coeliac_trunk'], 'Left gastric artery', 'Right gastric artery', 'Right gastro-omental artery', 'Left gastro-omental artery', 'Splenic artery', 'Common hepatic artery'], rules: [[any('gastric_arteries + coeliac_trunk + splenic_artery + hepatic_artery|^(Common|Proper)'), 1], [any('stomach'), 0.35]] } } },
  spleen: { need: 1, modes: { whole: [[any('spleen'), 1]], blood: { tags: [['Coeliac trunk', 'coeliac_trunk'], 'Splenic artery', 'Splenic vein'], rules: [[any('splenic_artery + coeliac_trunk + portal_vein|Splenic'), 1], [any('spleen'), 0.35], [any('pancreas'), 0.15]] } } },
  small_bowel: { need: 1, modes: { whole: [[any('small_bowel'), 1]], blood: { tags: [['Superior mesenteric artery', 'superior_mesenteric_artery|^$'], 'Arteries of the small bowel', 'Ileocolic artery', 'Superior mesenteric vein', 'Portal vein'], rules: [[any('superior_mesenteric_artery + portal_vein|mesenteric|^Portal vein'), 1], [any('small_bowel + large_bowel'), 0.22]] } } },
  large_bowel: { need: 1, modes: { whole: [[any('large_bowel'), 1]], blood: { tags: [['Superior mesenteric artery', 'superior_mesenteric_artery|^$'], 'Middle colic artery', 'Right colic artery', 'Ileocolic artery', 'Marginal artery of the colon', 'Left colic artery', 'Sigmoid arteries', 'Superior rectal artery', 'Inferior mesenteric vein'], rules: [[any('superior_mesenteric_artery|colic|colon + inferior_mesenteric_artery + portal_vein|mesenteric|^Portal vein'), 1], [m => m.userData.id === 'superior_mesenteric_artery' && !m.userData.bn, 1], [any('large_bowel'), 0.25]] } } },
  eye: { need: 1, side: 'R', skull: 1, modes: {
    whole: [[any('eye'), 1]],
    half: { cut: 'side', tags: ['Lens', 'Vitreous body', 'Retina', 'Choroid', 'Ciliary body', ['Sclera', '%sclera'], ['Cornea', '%cornea'], ['Iris', '%iris'], ['Optic nerve', 'nerve2']], rules: [[m => m.userData.id === 'eye' && m.userData.side === 'R' && m.userData.skull !== 'pupil', 1, null, 1], [m => m.userData.id === 'eye_inside' && m.userData.side === 'R' && m.userData.mat === 'vitreous', 0.16, null, 1], [m => m.userData.id === 'eye_inside' && m.userData.side === 'R', 1, null, 1], [m => m.userData.id === 'nerve2' && m.userData.skull && m.userData.side === 'R', 1, null, 1]] } } },
  adrenal: { need: 1, modes: { whole: [[any('adrenal + kidney'), 1]], blood: { tags: ['Suprarenal arteries', 'Inferior phrenic artery', 'Suprarenal vein'], rules: [[any('suprarenal_phrenic_arteries + inferior_vena_cava|uprarenal + renal_artery|Branches'), 1], [any('adrenal'), 0.55], [any('kidney'), 0.18], [any('abdominal_aorta + inferior_vena_cava|^Inferior vena'), 0.3]] } } }
};
// order in which "next layer" takes parts off, from outside in
export const LAYERS = [
  ['muscles', m => m.userData.sys === 'muscles'],
  ['glands', m => m.userData.sys === 'glands'],
  ['ribs', m => /^(ribs|costal_cartilages|sternum|clavicle|skull|mandible|teeth)$/.test(m.userData.id)],
  ['lungs', m => m.userData.id === 'lung' || m.userData.id === 'pulmonary_vessels' || m.userData.sys === 'cortex'],
  ['bowel', m => /^(small_bowel|large_bowel)$/.test(m.userData.id)],
  ['liver', m => /^(liver|stomach|diaphragm)$/.test(m.userData.id)],
  ['heart', m => !!HEART[m.userData.id] || m.userData.id === 'great_vessels'],
  ['pancreas', m => /^(pancreas|spleen|bladder|urethra|seminal_vesicle|deferent_duct)$/.test(m.userData.id)],
  ['kidneys', m => /^(kidney|adrenal|ureter)$/.test(m.userData.id)],
  ['veins', m => m.userData.sys === 'veins']
];
const NOTE = { boneGhost: 0.16 }, BRAINKEY = /^(lobe:|id:(cerebral_wm|cerebellum|vermis|hippocampus|amygdala|caudate|putamen|pallidum|thalamus|midbrain|pons|medulla)@)/;

export function install(Brain, H) {
  const P = Brain.prototype, reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---------------------------------------------------------------- which system and which regions a mesh belongs to
  P.classify = function (m) {
    const u = m.userData, id = u.id, inf = this.info[id] || {}, l = inf.lobe || '';
    if (u.x4 === 'joints' || u.x4 === 'female') { u.sys = 'own'; u.rg = 't'; return; }
    let s; if (u.x4 === 'fill') { u.sys = 'fill'; u.rg = 'h'; return; }
    if (u.x4 === 'glands' || u.skull === 'gland') s = 'glands'; else if (u.soft) s = 'muscles'; else if (u.men) s = 'meninges'; else if (u.vein) s = 'veins';
    else if (u.skull) s = u.skull === 'nerve' ? 'nerves' : u.skull === 'bone' || u.skull === 'tooth' ? 'bones' : u.skull === 'muscle' ? (/^m_(lat|med|sup|inf|levator_palp)/.test(id) || id === 'm_stapedius' ? 'eyes' : 'muscles') : u.skull === 'cartilage' ? 'bones' : 'eyes';
    else if (u.spine) { const k = u.spine; s = k === 'organ' ? 'organs' : k === 'bone' || k === 'disc' || k === 'cartilage' ? 'bones' : k === 'muscle' ? 'muscles' : k === 'artery' ? 'arteries' : k === 'vein' ? 'veins' : k === 'dura' || k === 'grey' ? 'inner' : 'nerves'; }
    else if (u.art) s = 'arteries';
    else if (l === 'cranial nerves') s = 'nerves'; else if (l === 'white matter' || l === 'ventricles') s = l === 'ventricles' ? 'ventricles' : (id === 'cerebral_wm' ? 'wm' : 'inner'); else s = CORTEX[l] ? 'cortex' : 'brain';
    u.sys = s;
    let r;
    if (u.reg) r = u.reg;
    else if (s === 'glands') r = /^(thyroid|parathyroid)$/.test(id) ? 'ht' : /^(thymus|testis|prostate)$/.test(id) ? 't' : 'h';
    else if (/^muscles_(shoulder|arm|forearm|hand)$/.test(id) || /^(humerus|radius|ulna|hand_bones|radial_artery|ulnar_artery|median_nerve|ulnar_nerve|radial_nerve|musculocutaneous_nerve|axillary_nerve|suprascapular_nerve|brachial_plexus|axillary_branches|arm_veins|subclavian_artery)$/.test(id)) r = 'a';
    else if (id === 'muscles_neck_deep') r = 'h';
    else if (id === 'scapula' || id === 'clavicle' || id === 'subclavian_vein') r = 'ta';
    else if (/^muscles_(thigh|leg|foot)$/.test(id) || /^(femur|patella|tibia|fibula|foot_bones|femoral_artery|popliteal_artery|anterior_tibial_artery|posterior_tibial_artery|sciatic_nerve|tibial_nerve|common_fibular_nerve|sural_nerve|saphenous_nerve|plantar_nerves|femoral_nerve|obturator_nerve|deep_leg_veins|saphenous_veins|deep_femoral_artery|posterior_femoral_cutaneous_nerve|lateral_femoral_cutaneous_nerve)$/.test(id)) r = 'l';
    else if (id === 'muscles_hip' || id === 'hip_bone' || id === 'external_iliac_artery' || /gluteal_nerve/.test(id)) r = 'tl';
    else if (/^(spinal_cord|vagal_trunks|sympathetic_trunk|nerve10|phrenic_nerve|dural_sac)$/.test(id)) r = 'ht';
    else if (/^(aortic_arch|superior_vena_cava|brachiocephalic_vein|brachiocephalic_trunk)$/.test(id)) r = 't';
    else if (/^(common_carotid|internal_jugular_vein|m_trapezius)$/.test(id)) r = 'ht';
    else if (/^(vert|disc|sn)_C/.test(id) || id === 'cervical_plexus' || id === 'vertebral_artery_v1v3') r = 'h';
    else if (u.body || (u.spine && l !== 'spinal arteries') || SPINE_L[l]) r = 't';
    else r = 'h';
    u.rg = r;
  };
  const SPINE_L = { 'spinal cord': 1, 'spinal nerves': 1, 'vertebral column': 1, 'spinal arteries': 1, plexuses: 1, skeleton: 1, 'body arteries': 1, organs: 1 };

  // ---------------------------------------------------------------- loading the new files
  const loader = (key, sec, tag, extra) => function () {
    if (this[tag] || !this.mf[sec]) return Promise.resolve();
    if (this[tag + 'P']) return this[tag + 'P'];
    return (this[tag + 'P'] = this.secLoad(sec).then(({ buf, meshes }) => {
      if (this.disposed) return; const list = [];
      for (const me of meshes) {
        const g = H.buildGeo(sec, me, buf);
        const mm = new THREE.Mesh(g, extra(me, g)); mm.userData = { id: me.id, side: me.side, spine: me.kind, body: true, bn: me.bn, mat: me.mat, of: me.of, x4: sec };
        mm.visible = false; this.group.add(mm); this.meshes.push(mm); list.push(mm); (this.byId[me.id] = this.byId[me.id] || []).push(mm);
      }
      this[tag] = list; this.apply(); if (this.opts.onBody) this.opts.onBody();
    }).catch(() => { this[tag + 'P'] = null; }));
  };
  P.ensureMuscles = loader('mus4', 'muscles', 'mus4', (me, g) => H.muscleMaterial(me, g));
  P.ensureVessels = loader('ves4', 'vessels', 'ves4', me => {
    const blue = me.kind === 'vein' ? !/pulmonary/.test(me.id) : /pulmonary/.test(me.id);
    const m = me.kind === 'vein' ? H.veinMaterial({ id: me.id, kind: 'vein_sup' }) : H.arteryMaterial(); m.userData.col = me.id === 'portal_vein' ? '#6d4fa8' : blue ? '#3f63b0' : '#b3262e'; m.color.set(m.userData.col); return m; });
  P.ensureGlands = loader('gld4', 'glands', 'gld4', me => H.organMaterial(me));
  P.ensureJoints = loader('jnt4', 'joints', 'jnt4', me => H.organMaterial(me)); P.ensureFemale = loader('fem4', 'female', 'fem4', me => H.organMaterial(me));
  P.ensureInside = loader('ins4', 'inside', 'ins4', me => H.organMaterial(me));
  // v4.1 the inside of the lobes and the cerebellum: grey and white matter on every cut face, so that nothing taken away is an empty shell
  P.ensureFill = loader('fill4', 'fill', 'fill4', (me, g) => {
    const c = g.attributes.color, A = [0.46, 0.285, 0.235], B = [0.78, 0.68, 0.545]; for (let i = 0; i < c.count; i++) { const t = c.getX(i); c.setXYZ(i, A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
    const m = new H.Phys({ color: '#ffffff', roughness: 0.5, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.4, transparent: true, opacity: 1, vertexColors: true, side: THREE.DoubleSide }); m.userData.col = '#ffffff'; return m; });
  // slivers of surface that hang on no lobe (labels deep in a closed sulcus): left out while parts are apart
  P.trimShards = function () {
    if (this.trim4 || !this.fill4) return; if (this.meshes.some(m => m.userData.sys === 'cortex' && m.geometry.lod)) { this.fullSec('brain', 'a'); return false; } this.trim4 = true;   // needs the full surface
    const G = {}; for (const m of this.meshes) if (m.userData.sys === 'cortex' && m.geometry.index) (G[this.keyOf(m)] = G[this.keyOf(m)] || []).push(m);
    for (const ms of Object.values(G)) { const id = new Map(), par = [], find = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
      const maps = ms.map(m => { const A = m.geometry.attributes.position, o = new Int32Array(A.count); for (let i = 0; i < A.count; i++) { const k = (Math.round(A.getX(i) * 20) + 4096) * 67108864 + (Math.round(A.getY(i) * 20) + 4096) * 8192 + Math.round(A.getZ(i) * 20) + 4096; let j = id.get(k); if (j === undefined) { j = par.length; par.push(j); id.set(k, j); } o[i] = j; } return o; });
      ms.forEach((m, n) => { const I = m.geometry.index.array, o = maps[n]; for (let i = 0; i < I.length; i += 3) { const a = find(o[I[i]]); par[find(o[I[i + 1]])] = a; par[find(o[I[i + 2]])] = a; } });
      const cnt = new Map(); ms.forEach((m, n) => { const I = m.geometry.index.array; for (let i = 0; i < I.length; i += 3) { const a = find(maps[n][I[i]]); cnt.set(a, (cnt.get(a) || 0) + 1); } });
      const lim = Math.max(...cnt.values()) * 0.02; ms.forEach((m, n) => { const I = m.geometry.index.array, q = []; for (let i = 0; i < I.length; i += 3) if (cnt.get(find(maps[n][I[i]])) >= lim) q.push(I[i], I[i + 1], I[i + 2]); if (q.length < I.length) m.userData.ix4 = [m.geometry.index, new THREE.BufferAttribute(new I.constructor(q), 1)]; }); }
  };
  P.setTrim = function () { if (this.fillNow && this.trimShards() === false) return; if (!!this.trimmed === !!this.fillNow) return; this.trimmed = !!this.fillNow; for (const m of this.meshes) { const x = m.userData.ix4; if (x) m.geometry.setIndex(x[this.trimmed ? 1 : 0]); } };
  P.fillOn = function () {     // needed as soon as one part of the brain is away from its place
    if (!this.fill4) return false; if (this.off4) for (const [k, o] of this.off4) if (BRAINKEY.test(k) && (o.gone || o.cur.length() > 0.05 || (o.to && o.to.length() > 0.05))) return true; return false; };
  P.ensureClinic = function () { return this.clinP || (this.clinP = fetch('assets/data/clinic3d.json?v=426').then(r => r.json()).then(d => (this.clin = d)).catch(() => { this.clinP = null; })); };

  // ---------------------------------------------------------------- the body: regions and systems
  // cfg: {reg: 'htal' (any combination), sys: {bones: 0|1|2, muscles, organs, arteries, veins, nerves, brain}} or null (brain view)
  P.setBody = function (cfg, quiet) {
    const was = this.bm4, sameR = was && cfg && was.reg === cfg.reg;
    if (cfg) this.bodyFirst = !this.fibsAdded; else { this.bodyFirst = false; if (this.mf) { if (this.opts.fibres === false) this.ensureDeep(); else this.ensureFibres(); if (this.nerveMode !== 'hide' && this.opts.labels) this.ensureSkull('a'); } }
    this.bm4 = cfg ? { reg: cfg.reg, sys: Object.assign({}, cfg.sys), only: cfg.only || null } : null;
    if (!cfg) { if (was) { this.takeReset(true); this.dive4 = null; this.endDive(); if (this.controls) { this.framed = this.fitted = this.framedSp = false; const c = this.center0 || this.center, r = this.radius0 || this.radius; this.setLimits(c, r, r * 15); this.fly(c, r * 2.6, new THREE.Vector3(-1, 0.1, 0), 900); } } this.apply(); return Promise.resolve(); }
    const S = cfg.sys, jobs = [], hd = /h/.test(cfg.reg);
    // v4.3 only what is shown is fetched: nerves alone are under 1 MB
    if (S.nerves) jobs.push(this.ensureSpine('a'), this.ensureBody('a'), hd && this.ensureSkull('a')); if (S.bones) jobs.push(this.ensureSpine(), this.ensureBody(), hd && this.ensureSkull());
    if (S.organs) jobs.push(this.ensureOrgans()); if (S.arteries) jobs.push(this.ensureSpine('b'), this.ensureBody('b'), this.ensureArteries(), this.ensureVessels(), this.ensureOrgans()); if (S.veins) jobs.push(this.ensureVeins(), this.ensureVessels());
    if (S.muscles) jobs.push(this.ensureSpine('b'), this.ensureMuscles(), this.ensureSoft(), this.ensureSkull());
    if (S.glands) jobs.push(this.ensureGlands(), this.ensureOrgans(), hd && this.ensureSkull('b'));
    this.apply(); const hold = this.lodHold = {};       // which copy to draw is decided once the camera is on its way
    return Promise.all(jobs).then(() => { if (this.disposed || this.bm4 !== null && !this.bm4) return; this.apply(); return this.warmed(); }).then(() => { if (this.lodHold === hold) this.lodHold = null; if (this.disposed || this.bm4 !== null && !this.bm4) return; if (!quiet && !sameR && !this.dive4 && !(this.arc && this.arc.route)) { if (Object.keys(this.focus).length) { this.fSig = null; this.frame4(); } else this.frameBody(); } });
  };
  const RBOX = { h: [[-95, -175, -112], [95, 118, 105]], t: [[-150, -640, -75], [150, -178, 115]], a: [[-235, -870, -80], [235, -175, 130]], l: [[-190, -1520, -110], [190, -545, 140]] };
  P.frameBody = function (ms) {
    if (!this.bm4 || !this.controls) return; const b = new THREE.Box3();
    for (const c of this.bm4.reg) { const q = RBOX[c]; b.union(new THREE.Box3(new THREE.Vector3(...q[0]), new THREE.Vector3(...q[1]))); }
    this.flyBox(b, null, ms);
  };
  P.flyBox = function (b, dir, ms) {
    const sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2), W = this.el.clientWidth, Hh = this.el.clientHeight;
    const big = sz.y > 700, d = Math.max(sz.y / 2 / t * (Hh / Math.max(120, Hh - (big ? 26 : 70))), Math.max(sz.x, sz.z * 0.7) / 2 / t / this.camera.aspect) * (big ? 1.0 : 1.05) + (big ? 40 : Math.min(sz.z, sz.x) / 2), r = sz.length() / 2;
    this.setLimits(c, Math.max(r, 60), Math.max(d * 3, 900)); this.fitC = { b, dir };
    const u = dir ? new THREE.Vector3(...dir).normalize() : new THREE.Vector3(-0.3, 0.05, -1).normalize(); this.shadowOn = false; this.center4 = c; this.radius4 = r;
    this.fly(c, d, u, ms || 1000);
  };
  P.boxOf = function (test) { const b = new THREE.Box3(); for (const m of this.meshes) if (test(m)) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox); } return b; };

  // ---------------------------------------------------------------- look inside one organ
  P.setDive = function (id, mode, cutAt) {
    const D = id && DIVES[id], wasId = this.dive4 && this.dive4.id; this.endDive(true);
    if (!D) { const had = !!this.dive4; this.dive4 = null; if (had) { this.takeReset(true); this.apply(); if (this.bm4) this.frameBody(); } return Promise.resolve(); }
    const R = D.modes[mode] || D.modes.whole, spec = Array.isArray(R) ? { rules: R } : R;
    if (wasId !== id || (this.dive4 && this.dive4.mode !== mode)) this.takeReset(true);
    const dv = this.dive4 = { id, mode, spec, cutAt: cutAt == null ? 0.5 : cutAt }; if (this.lab) this.setLabel(null);
    return Promise.all([this.ensureOrgans(), this.ensureInside(), this.ensureVessels(), this.ensureBody(), this.ensureArteries(), spec.flow || spec.cut || spec.tags ? this.ensureClinic() : null, D.skull ? this.ensureSkull() : null, D.joints ? this.ensureJoints() : null, D.female ? this.ensureFemale() : null, D.chest ? this.ensureMuscles() : null, D.chest ? this.ensureSpine() : null]).then(() => {
      if (this.disposed || this.dive4 !== dv) return;
      dv.on = m => { for (const r of spec.rules) if (r[0](m)) return r; return null; };
      const sd = D.side && mode !== 'blood' && mode !== 'whole' ? D.side : null, main = this.boxOf(m => { const r = dv.on(m); if (spec.box) return r && any(spec.box)(m); return r && (!sd || m.userData.side === sd) && (m.userData.id === id || m.userData.of === id || HEART[id] && HEART[m.userData.id]) && r[1] > 0; }); dv.box = main;
      if (spec.cut) this.cutPlane(dv);
      if (spec.seg) { const c = main.getCenter(new THREE.Vector3()); this.meshes.filter(M(spec.seg)).forEach(m => { const k = this.boxOf(q => q === m).getCenter(new THREE.Vector3()).sub(c).multiplyScalar(spec.gap * 2); this.moveKey(this.keyOf(m), k, true); }); }
      if (spec.flow) this.startHeartFlow();
      if (spec.beat === 'cond') this.condOn = true;
      this.apply(); if (spec.tags) this.diveTags(spec.tags);
      if (wasId !== id || dv.first !== false || spec.view) { const b = main.clone(); if (spec.seg) b.expandByScalar(b.getSize(new THREE.Vector3()).length() * 0.06); if (spec.flow) b.expandByScalar(14); if (spec.cut === 'echo') b.expandByPoint(this.fan(spec.win).p);
        this.flyBox(b.expandByScalar(spec.pad == null ? 6 : spec.pad), spec.view ? spec.view : spec.cut ? dv.view : id === 'heart' ? (mode === 'conduction' ? [-0.45, 0.12, -1] : [-0.25, 0.1, -1]) : id === 'pancreas' || id === 'kidney' || id === 'eye' ? [0.05, 0.12, -1] : null, 1000); }
    });
  };
  P.endDive = function () {
    this.condOn = false; this.heartFlow = false; if (this.pfx) for (const k of ['hblue', 'hred']) if (this.pfx[k]) this.pfx[k].tgt = 0;
    if (this.fan4) { this.group.remove(this.fan4); this.fan4 = null; } this.clearTags(); this.cut4 = null; H.CAP.value = 0;
  };
  // the cutting plane: for the heart through the apex, the mitral and the tricuspid valve (the four-chamber view)
  P.cutPlane = function (dv) {
    const C = dv.box.getCenter(new THREE.Vector3()), sz = dv.box.getSize(new THREE.Vector3()); let n, o, span;
    if (dv.spec.cut === 'heart' && this.clin) { const p = this.clin.pts, V = a => new THREE.Vector3(a[0], a[2], -a[1]), a = V(p.apex), mv = V(p.mv), tv = V(p.tv);
      n = mv.clone().sub(a).cross(tv.clone().sub(a)).normalize(); if (n.z > 0) n.negate();      // n points to the viewer (front and up)
      o = a.clone().add(mv).add(tv).divideScalar(3); span = 34; dv.view = [n.x, n.y, n.z];
    } else if (dv.spec.cut === 'echo' && this.clin) { const F = this.fan(dv.spec.win); n = F.n.clone(); if (n.z > 0) n.negate(); o = F.p.clone(); span = 14; dv.view = [n.x, n.y + (Math.abs(n.y) > 0.9 ? 0 : 0.0), n.z]; if (!this.fan4) this.showFan(F);
    } else if (dv.spec.cut === 'duct') {          // the plane that follows the pancreatic duct
      const A = this.meshes.find(M('pancreatic_duct')).geometry.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3(), N = A.count; for (let i = 0; i < N; i++) c.add(v.fromBufferAttribute(A, i)); c.divideScalar(N);
      let best = 1e12; n = new THREE.Vector3(0, 0, -1); for (let a = -70; a <= 70; a += 2) for (let b = -70; b <= 70; b += 2) { const p = a * Math.PI / 180, q = b * Math.PI / 180, w = new THREE.Vector3(Math.sin(p) * Math.cos(q), Math.sin(q), -Math.cos(p) * Math.cos(q)); let e = 0; for (let i = 0; i < N; i += 23) { const d = (A.getX(i) - c.x) * w.x + (A.getY(i) - c.y) * w.y + (A.getZ(i) - c.z) * w.z; e += d * d; } if (e < best) { best = e; n = w; } }
      o = c; span = 14; dv.view = [n.x, n.y, n.z];
    } else if (dv.spec.cut === 'side') { n = new THREE.Vector3(1, 0, 0); o = C; span = sz.x * 0.46; dv.view = [1, 0.12, -0.4];
    } else { n = new THREE.Vector3(0, 0, -1); o = C; span = sz.z * 0.46; dv.view = [0.12, 0.12, -1]; }
    o = o.clone().addScaledVector(n, (0.5 - dv.cutAt) * 2 * span);
    dv.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n.clone().negate(), o); H.CAP.value = 1;
  };
  P.setCutAt = function (x) { const dv = this.dive4; if (!dv || !dv.spec.cut) return; dv.cutAt = x; if (dv.box) { this.cutPlane(dv); this.noTween = true; this.apply(); this.noTween = false; } };
  // names beside the picture, each with a fine line to its part: two columns that never overlap
  // an entry: 'Name' (the part with that name) | ['Name', '@ra'] (a point of clinic3d.json) | ['Name', 'id|pattern'] | ['Name', [x, y, z]]
  P.diveTags = function (list) {
    this.clearTags(); const L = document.createElement('div'), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), T = this.opts.tr || (s => s); L.className = 'tg4'; L.setAttribute('role', 'group'); L.appendChild(svg); const items = [];
    for (const q of list) {
      const name = Array.isArray(q) ? q[0] : q, src = Array.isArray(q) ? q[1] : null; let pos, m = null;
      if (Array.isArray(src)) pos = new THREE.Vector3(src[0], src[2], -src[1]);
      else if (src && src[0] === '@') { const P0 = this.clin && this.clin.pts[src.slice(1)]; if (!P0) continue; pos = new THREE.Vector3(P0[0], P0[2], -P0[1]); if (this.dive4 && this.dive4.plane) { if (this.dive4.spec.cut === 'echo' && Math.abs(this.dive4.plane.distanceToPoint(pos)) > 11) continue; this.dive4.plane.projectPoint(pos.clone(), pos); } }
      else { const t = src && src[0] === '%' ? k => k.userData.id === 'eye' && k.userData.skull === src.slice(1) && k.userData.side === 'R' : src ? M(src) : (k => k.userData.bn === name && !!(this.dive4 ? this.dive4.on(k) : 1)); m = this.meshes.find(k => t(k) && (!this.dive4 || this.dive4.on(k))) || this.meshes.find(k => t(k)); if (!m) continue; pos = this.midPoint(m); }
      const el = document.createElement(m ? 'button' : 'span'); if (m) { el.type = 'button'; el.addEventListener('click', () => { if (this.opts.onPick) this.opts.onPick(m.userData.id, m.userData.bn, m.userData.side); }); }
      const sh = SHORT[name]; if (sh) { const bb = document.createElement('b'); bb.textContent = sh; el.appendChild(bb); el.appendChild(document.createTextNode(' ')); } el.appendChild(document.createTextNode(T(name)));
      if (q[2]) el.className = 'n'; const num = Array.isArray(q) && q[2]; if (num) { const i = document.createElement('i'); i.textContent = num; el.insertBefore(i, el.firstChild); }
      const ln = document.createElementNS(NS, 'polyline'), dt = document.createElementNS(NS, 'circle'); dt.setAttribute('r', '2.6'); svg.appendChild(ln); svg.appendChild(dt); L.appendChild(el);
      items.push({ el, ln, dt, pos, m, w: 0 });
    }
    this.el.appendChild(L); items.forEach(t => { t.w = t.el.offsetWidth; t.h = t.el.offsetHeight; }); this.tags4 = { L, svg, items, v: new THREE.Vector3() }; this.dirty = true;
  };
  const SHORT = { 'Left anterior descending artery': 'LAD', 'Right coronary artery': 'RCA', 'Circumflex branch': 'LCX', 'Posterior descending artery': 'PDA', 'Left coronary artery': 'LCA' };
  P.midPoint = function (m) { const A = m.geometry.attributes.position, c = this.boxOf(q => q === m).getCenter(new THREE.Vector3()), pl = this.dive4 && this.dive4.plane; let best = 0, bd = 1e12;
    for (let i = 0, k = Math.max(1, Math.floor(A.count / 4000)); i < A.count; i += k) { const x = A.getX(i), y = A.getY(i), z = A.getZ(i); if (pl && pl.normal.x * x + pl.normal.y * y + pl.normal.z * z + pl.constant < 0) continue; const d = (x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2; if (d < bd) { bd = d; best = i; } } return new THREE.Vector3(A.getX(best), A.getY(best), A.getZ(best)); };
  // which part is seen where: every part drawn in its own flat colour on a small canvas; the name points to the middle of what is seen
  P.aimTags = function () {
    const G = this.tags4; if (!G) return; const ms = this.meshes.filter(m => m.visible), W = 320, Hh = Math.max(80, Math.round(320 / this.camera.aspect)), rt = new THREE.WebGLRenderTarget(W, Hh), keep = [], r = this.renderer, bg = this.scene.background, cc = new THREE.Color(), hid = [];
    const want = new Set(G.items.map(t => t.m)), solid = m => m.material.opacity > 0.6 || want.has(m);
    this.scene.traverse(o => { if ((o.isPoints || o.isSprite || o.isLine || (o.isMesh && !this.meshes.includes(o))) && o.visible) { hid.push(o); o.visible = false; } });
    ms.forEach((m, i) => { keep.push(m.material); if (!solid(m)) { m.visible = false; return; } m.material = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(((i + 1) & 255) / 255, ((i + 1) >> 8) / 255, 0, THREE.LinearSRGBColorSpace), side: THREE.DoubleSide, clippingPlanes: keep[i].clippingPlanes, toneMapped: false, fog: false }); });
    this.scene.background = null; const ca = r.getClearAlpha(); r.getClearColor(cc); r.setClearColor(0x000000, 0); const sm = r.shadowMap.autoUpdate; r.setRenderTarget(rt); r.clear(); r.render(this.scene, this.camera); const px = new Uint8Array(W * Hh * 4); r.readRenderTargetPixels(rt, 0, 0, W, Hh, px); r.setRenderTarget(null); r.setClearColor(cc, ca); r.shadowMap.autoUpdate = sm; this.scene.background = bg; rt.dispose();
    ms.forEach((m, i) => { if (m.material !== keep[i]) { m.material.dispose(); m.material = keep[i]; } m.visible = true; }); hid.forEach(o => { o.visible = true; });
    for (const t of G.items) { if (!t.m) continue; const id = ms.indexOf(t.m) + 1; let sx = 0, sy = 0, n = 0; for (let k = 0; k < W * Hh; k++) if (px[4 * k] + 256 * px[4 * k + 1] === id) { sx += k % W; sy += (k / W) | 0; n++; } if (n < 3) continue; sx /= n; sy /= n;
      let bx = 0, by = 0, bd = 1e9; for (let k = 0; k < W * Hh; k++) if (px[4 * k] + 256 * px[4 * k + 1] === id) { const x = k % W, y = (k / W) | 0; let e = (x - sx) ** 2 + (y - sy) ** 2; if (x > 0 && x < W - 1 && y > 0 && y < Hh - 1) for (const d of [1, -1, W, -W]) if (px[4 * (k + d)] + 256 * px[4 * (k + d) + 1] !== id) e += 6; if (e < bd) { bd = e; bx = x; by = y; } }
      if (this.dive4 && /^(coronary|blood)$/.test(this.dive4.mode)) {   // vessels: name the stretch that lies nearest to the viewer
        const P2 = []; for (let k = 0; k < W * Hh; k++) if (px[4 * k] + 256 * px[4 * k + 1] === id) P2.push(k); let nd = 1e9;
        for (let c = 0; c < 14; c++) { const k = P2[Math.floor((c + 0.5) / 14 * P2.length)], x = k % W, y = (k / W) | 0; this.ray.setFromCamera(new THREE.Vector2((x + 0.5) / W * 2 - 1, (y + 0.5) / Hh * 2 - 1), this.camera); const q = this.ray.intersectObject(t.m, false)[0]; if (!q) continue; const e = q.distance + 0.12 * Math.hypot(x - sx, y - sy); if (e < nd) { nd = e; bx = x; by = y; } } }
      this.ray.setFromCamera(new THREE.Vector2((bx + 0.5) / W * 2 - 1, (by + 0.5) / Hh * 2 - 1), this.camera); const cp = t.m.material.clippingPlanes || [], h = this.ray.intersectObject(t.m, false).find(q => !cp.some(p => p.distanceToPoint(q.point) < 0)); if (h) t.pos.copy(h.point).sub(t.m.position); }
    this.dirty = true;
  };
  P.clearTags = function () { if (this.tags4) { this.tags4.L.remove(); this.tags4 = null; } };
  P.tickTags = function () {
    const G = this.tags4; if (!G.aimed && !this.flight && !this.moving4 && !this.tweening) { G.aimed = true; this.aimTags(); } const W = this.el.clientWidth, Hh = this.el.clientHeight, top = 52, bot = Hh - 62; if (!W) return; let x0 = 1e9, x1 = -1e9;
    if (G.W !== W || G.H !== Hh) { G.W = W; G.H = Hh; G.svg.setAttribute('width', W); G.svg.setAttribute('height', Hh); G.items.forEach(t => { t.w = t.el.offsetWidth; t.h = t.el.offsetHeight; }); }
    for (const t of G.items) { G.v.copy(t.pos); if (t.m) G.v.add(t.m.position); G.v.project(this.camera); t.x = (G.v.x + 1) / 2 * W; t.y = (1 - G.v.y) / 2 * Hh; x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x); }
    const mid = (x0 + x1) / 2, half = Math.ceil(G.items.length / 2), hy = Math.max(6, (x1 - x0) * 0.05); let L = [], R = [];
    for (const t of G.items) { if (t.sd === undefined || Math.abs(t.x - mid) > hy) t.sd = t.x < mid ? 0 : 1; (t.sd ? R : L).push(t); }
    if (L.length > half + 1) { L.sort((a, b) => a.x - b.x); R = R.concat(L.splice(half + 1)); } else if (R.length > half + 1) { R.sort((a, b) => b.x - a.x); L = L.concat(R.splice(half + 1)); }
    [L, R].forEach((c, side) => { c.sort((a, b) => a.y - b.y); const g = 4; let y = top; for (const t of c) { t.ty = Math.max(y, t.y - t.h / 2); y = t.ty + t.h + g; } let lim = bot; for (let i = c.length - 1; i >= 0; i--) { const t = c[i]; if (t.ty + t.h > lim) t.ty = lim - t.h; lim = t.ty - g; }
      for (const t of c) { const pad = 34, X = side ? Math.min(W - t.w - 8, x1 + pad) : Math.max(8, x0 - pad - t.w), ex = side ? X : X + t.w, ey = t.ty + t.h / 2; t.el.style.transform = `translate(${X.toFixed(1)}px,${t.ty.toFixed(1)}px)`;
        const kx = side ? Math.max(t.x, ex - 12) : Math.min(t.x, ex + 12); t.ln.setAttribute('points', `${ex.toFixed(1)},${ey.toFixed(1)} ${kx.toFixed(1)},${ey.toFixed(1)} ${t.x.toFixed(1)},${t.y.toFixed(1)}`); t.dt.setAttribute('cx', t.x.toFixed(1)); t.dt.setAttribute('cy', t.y.toFixed(1)); } });
  };
  P.startHeartFlow = function () {
    if (!this.clin) return; this.heartFlow = true;
    if (!this.pfx || !this.pfx.hblue) { const mk = k => Object.entries(this.clin.flow).filter(([n]) => n.startsWith(k)).map(([, q]) => { const n = q.length, A = new Float32Array(3 * n), W = new Float32Array(n), D = new Float32Array(n), R = new Float32Array(n);
        q.forEach((p, i) => { A[3 * i] = p[0]; A[3 * i + 1] = p[2]; A[3 * i + 2] = -p[1]; W[i] = p[3]; if (i) D[i] = D[i - 1] + Math.hypot(A[3 * i] - A[3 * i - 3], A[3 * i + 1] - A[3 * i - 2], A[3 * i + 2] - A[3 * i - 1]); }); return { P: A, R, D, W, len: D[n - 1] }; });
      this.addParticles('hblue', mk('blue'), 'hblue', 520); this.addParticles('hred', mk('red'), 'hred', 620); }
    if (!reduce()) for (const k of ['hblue', 'hred']) if (this.pfx[k]) this.pfx[k].tgt = 1;
  };

  // ---------------------------------------------------------------- take apart: every part can be pulled aside
  // unit of a mesh: what moves together
  P.keyOf = function (m) {
    const u = m.userData, id = u.id, inf = this.info[id] || {};
    if (this.dive4) return 'm:' + m.uuid;
    if (u.x4 === 'fill') return u.of + '@' + u.side;
    if (HEART[id]) return 'id:heart@M'; if (id === 'pulmonary_vessels') return 'id:lung@' + u.side;
    if (u.sys === 'cortex') return 'lobe:' + inf.lobe + '@' + u.side;
    if (id === 'cerebral_wm') return 'id:cerebral_wm@' + u.side;
    if (u.of) return 'id:' + u.of + '@' + u.side;
    if (u.x4 || u.soft) return 'bn:' + id + '|' + (u.bn || '') + '@' + u.side;
    if (/^(hand|foot)_bones$/.test(id) && u.bn) return 'bn:' + id + '|' + u.bn + '@' + u.side;
    if (id === 'liver' && u.bn) return 'bn:liver|' + u.bn + '@M';
    if (/^(eye|nerve2)$/.test(id) && u.skull) return 'id:eye@' + u.side;
    return 'id:' + id + '@' + u.side;
  };
  P.unit = function (key) { return this.meshes.filter(m => this.keyOf(m) === key); };
  P.unitName = function (key) { const q = key.slice(key.indexOf(':') + 1), k = key.slice(0, key.indexOf(':')), side = q.split('@')[1];
    if (k === 'm') { const m = this.meshes.find(x => x.uuid === q); return m ? { id: m.userData.id, bn: m.userData.bn, side: m.userData.side } : {}; }
    const b = q.split('@')[0].split('|'); return { lobe: k === 'lobe' ? b[0] : null, id: b[0], bn: b[1] || null, side }; };
  P.setTake = function (on) {
    this.take4 = !!on; const c = this.controls; if (!c) return;
    c.touches.TWO = on ? THREE.TOUCH.DOLLY_ROTATE : THREE.TOUCH.DOLLY_PAN; c.mouseButtons.RIGHT = on ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
    this.tkSel = null; this.tkAt = null; if (on) this.ensureDeep(); if (on && (!this.bm4 || (this.bm4.sys.brain && this.bm4.reg.includes('h')))) this.ensureFill();
    this.el.classList.toggle('taking', !!on); this.apply();
  };
  // what is selected: the whole part that moves lights up and carries its name, from the first touch on
  const TKC = '#ff9a00';
  P.takeSelect = function (key, h) {
    const old = this.tkSel; this.tkSel = key || null;
    if (old !== this.tkSel) for (const m of this.meshes) { const e = m.material.emissive; if (!e) continue; const k = this.keyOf(m); if (k === key) { e.set(TKC); m.material.emissiveIntensity = 0.3; } else if (k === old) e.set('#000000'); }
    this.tkAt = key ? { p: h ? h.point.clone().sub(h.object.position) : this.midPoint(this.unit(key)[0]).sub(this.unit(key)[0].position), m: h ? h.object : this.unit(key)[0] } : null;
    if (this.lab) { this.setLabel(null); if (key) { this.lab.classList.remove('pop'); void this.lab.offsetWidth; this.lab.classList.add('pop'); } } this.dirty = true;
  };
  P.takeState = function () { return { on: !!this.take4, sel: this.tkSel ? { key: this.tkSel, name: this.unitName(this.tkSel) } : null, list: [...(this.off4 || new Map()).entries()].filter(([, o]) => !o.auto && !o.back).map(([k, o]) => ({ key: k, gone: !!o.gone, layer: o.layer || null, name: this.unitName(k) })), undo: (this.hist4 || []).length }; };
  P.moveKey = function (key, vec, auto) { this.off4 = this.off4 || new Map(); const o = this.off4.get(key) || { cur: new THREE.Vector3() }; o.to = vec.clone(); o.back = false; if (auto) { o.auto = true; o.base = vec.clone(); } this.off4.set(key, o); this.moving4 = true; };
  // put a part on the free side: away from the middle of the picture, in the plane of the screen
  P.pullAside = function (key, silent) {
    const ms = this.unit(key); if (!ms.length) return; const b = new THREE.Box3(); ms.forEach(m => { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox); });
    const c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2, right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1), t = this.controls.target;
    const fr = this.dive4 && this.dive4.box ? this.dive4.box.getSize(new THREE.Vector3()).length() / 2 : this.bm4 ? (/a/.test(this.bm4.reg) ? 235 : /t|l/.test(this.bm4.reg) ? 150 : 95) : this.radius;
    const x = c.clone().sub(t).dot(right), n = [...(this.off4 || new Map()).values()].filter(o => o.to && !o.auto && !o.gone && o.sx).length, ws = this.keyW || {}; let sx = x >= 0 ? 1 : -1; if (Math.abs(x) < fr * (/@[LR]$/.test(key) ? 0.02 : 0.12)) sx = n % 2 ? -1 : 1;
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * this.camera.position.distanceTo(t) * this.camera.aspect, want = Math.min(Math.max(fr + r * 0.8, fr * 1.15), Math.max(fr * 0.8, half - r * 0.85));
    const same = [...(this.off4 || new Map()).values()].filter(o => o.sx === sx).length, off = right.multiplyScalar(sx * want - x).addScaledVector(up, ((same % 5) - 2) * r * 0.12);
    this.pushHist(); this.moveKey(key, off); const o = this.off4.get(key); o.sx = sx; o.gone = false; o.auto = false; this.takeChanged(); };
  P.pushHist = function () { const s = new Map(); if (this.off4) for (const [k, o] of this.off4) s.set(k, { to: o.to ? o.to.clone() : null, gone: o.gone, auto: o.auto, base: o.base, layer: o.layer, sx: o.sx }); (this.hist4 = this.hist4 || []).push(s); if (this.hist4.length > 60) this.hist4.shift(); };
  P.takeUndo = function () { const s = (this.hist4 || []).pop(); if (!s) return; const old = this.off4 || new Map(), nw = new Map();
    for (const [k, q] of s) { const o = old.get(k); nw.set(k, Object.assign({ cur: o ? o.cur : new THREE.Vector3() }, q)); }
    for (const [k, o] of old) if (!nw.has(k)) nw.set(k, { cur: o.cur, to: null, back: true });
    this.off4 = nw; this.moving4 = true; this.takeSelect(null); this.apply(); this.takeChanged(); };
  P.putBack = function (key) { const o = this.off4 && this.off4.get(key); if (!o) return; this.pushHist(); if (o.base) { o.to = o.base.clone(); o.auto = true; o.gone = false; o.sx = 0; } else { o.to = null; o.gone = false; o.back = true; o.sx = 0; } this.moving4 = true; this.apply(); this.takeChanged(); };
  P.hideKey = function (key) { this.pushHist(); this.off4 = this.off4 || new Map(); const o = this.off4.get(key) || { cur: new THREE.Vector3() }; o.gone = true; o.auto = false; o.back = false; this.off4.set(key, o); this.apply(); this.takeChanged(); };
  P.takeReset = function (now) { if (this.tkSel) this.takeSelect(null); if (!this.off4 || !this.off4.size) { this.hist4 = []; this.takeChanged(); return; }
    if (now) { for (const [k] of this.off4) for (const m of this.unit(k)) m.position.set(0, 0, 0); this.meshes.forEach(m => { if (!m.userData.as) m.position.set(0, 0, 0); }); this.off4 = new Map(); this.hist4 = []; this.moving4 = false; }
    else { this.pushHist(); for (const o of this.off4.values()) { if (o.base) { o.to = o.base.clone(); o.auto = true; o.gone = false; } else { o.to = null; o.gone = false; o.back = true; } o.sx = 0; } this.moving4 = true; this.apply(); }
    this.takeChanged(); };
  // the next layer from outside in, for what is on show
  P.layerNext = function () { const shown = this.meshes.filter(m => this.on4(m) && !this.isGone(m)); this.takeSelect(null); for (const [name, test] of LAYERS) { const ks = [...new Set(shown.filter(test).map(m => this.keyOf(m)))]; if (!ks.length) continue; this.pushHist(); this.off4 = this.off4 || new Map();
      for (const k of ks) { const o = this.off4.get(k) || { cur: new THREE.Vector3() }; o.gone = true; o.layer = name; o.back = false; o.auto = false; this.off4.set(k, o); } this.apply(); this.takeChanged(); return name; } return null; };
  P.isGone = function (m) { if (!this.off4 || !this.off4.size) return false; const o = this.off4.get(this.keyOf(m)); return !!(o && o.gone); };
  P.takeChanged = function () { if (this.opts.onTake) this.opts.onTake(this.takeState()); };
  P.tickTake = function (dt) {
    let live = false, settled = false; const k = reduce() ? 1 : 1 - Math.exp(-dt * 7);
    for (const [key, o] of [...this.off4]) { const to = o.to || ZERO; if (this.drag4 && this.drag4.key === key) { live = true; continue; }
      o.cur.lerp(to, k); const d = o.cur.distanceTo(to); if (d < 0.05) o.cur.copy(to); else live = true; if (!o.ms) o.ms = this.unit(key); for (const m of o.ms) m.position.copy(o.cur);
      if (d < 0.05 && !o.to && !o.gone) { this.off4.delete(key); if (this.fillNow && !this.fillOn()) settled = true; } }
    if (settled) this.apply(); this.moving4 = live; this.dirty = true;
  };
  const ZERO = new THREE.Vector3();
  // dragging: returns true when a part was taken hold of
  P.takeDown = function (e) {
    if (!this.take4 || this.mv3 || e.shiftKey || e.button > 0 || (e.pointerType === 'touch' && !e.isPrimary)) return false; const h = this.hit4(e); if (!h) return false;
    const key = this.keyOf(h.object), n = this.camera.getWorldDirection(new THREE.Vector3()), o = (this.off4 && this.off4.get(key)) || null;
    this.drag4 = { key, id: e.pointerId, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(n, h.point), p0: h.point.clone(), from: o ? o.cur.clone() : new THREE.Vector3(), moved: false, x: e.clientX, y: e.clientY, mesh: h.object }; this.takeSelect(key, h); this.takeChanged();
    this.controls.enabled = false; try { this.renderer.domElement.setPointerCapture(e.pointerId); } catch (x) { /* not critical */ } return true;
  };
  P.takeMove = function (e) { const d = this.drag4; if (!d || e.pointerId !== d.id) return; if (!d.moved) { if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) < 6) return; d.moved = true; this.pushHist(); this.off4 = this.off4 || new Map(); if (!this.off4.has(d.key)) this.off4.set(d.key, { cur: d.from.clone() }); const o = this.off4.get(d.key); o.auto = false; o.back = false; o.sx = o.sx || 0; }
    this.aim(e); const q = this.ray.ray.intersectPlane(d.plane, new THREE.Vector3()); if (!q) return; const o = this.off4.get(d.key); o.cur.copy(d.from).add(q.sub(d.p0)); o.to = o.cur.clone(); for (const m of this.unit(d.key)) m.position.copy(o.cur); this.dirty = true; };
  P.takeUp = function (e) { const d = this.drag4; if (!d || e.pointerId !== d.id) return false; this.drag4 = null; this.controls.enabled = true;
    if (d.moved) { const o = this.off4.get(d.key); if (o.cur.length() < 4) { o.to = null; o.back = true; } this.moving4 = true; this.apply(); this.takeChanged(); }
    else { const o = this.off4 && this.off4.get(d.key); if (o && !o.auto && o.to && o.to.length() > 1) this.putBack(d.key); else this.pullAside(d.key); this.apply(); }
    return true; };
  P.markPart = function (id, bn) { const m = this.meshes.find(x => x.userData.id === id && x.visible && (!bn || x.userData.bn === bn)) || this.meshes.find(x => x.userData.id === id && (!bn || x.userData.bn === bn)); this.pick4 = m ? m.uuid : null; if (this.dive4) this.dive4.pick = this.pick4; this.noTween = true; this.apply(); this.noTween = false;
    if (!m || !bn || this.dive4) return; const b = this.boxOf(x => x === m), c = b.getCenter(new THREE.Vector3());      // name the part and go to it
    if (this.lab) { this.labAt = { p: c, m }; this.lab.querySelector('b').textContent = (this.opts.tr || (x => x))(bn); this.lab.querySelector('i').style.background = '#ffb020'; }
    if (this.bm4) this.flyBox(b.clone().expandByScalar(b.getSize(new THREE.Vector3()).length() * 0.6 + 14), null, 1000); };
  P.aim = function (e) { const b = this.renderer.domElement.getBoundingClientRect(); this.ptr.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); this.ray.setFromCamera(this.ptr, this.camera); };
  P.hit4 = function (e) { this.aim(e); const hs = this.ray.intersectObjects(this.meshes.filter(m => m.visible && m.material.opacity > 0.05), false).filter(h => { const c = h.object.material.clippingPlanes; return !c || !c.length || !c.some(p => p.distanceToPoint(h.point) < 0); }); return hs.find(h => h.object.material.opacity > 0.3) || hs[0] || null; };

  // ---------------------------------------------------------------- how everything looks in these modes
  const FACE = { eyes: 1 };
  P.on4 = function (m) {
    const u = m.userData; if (!u.sys) this.classify(m); const s = u.sys, id = u.id;
    if (this.dive4) return this.dive4.on ? !!this.dive4.on(m) : false;
    if (u.sys === 'own') return false;
    const B = this.bm4; if (!B) return false; let hit = false; for (const c of u.rg) if (B.reg.includes(c)) { hit = true; break; } if (!hit) return false;
    if (B.only) { const sd = B.only.ids[id + '@' + u.side], o = sd !== undefined ? sd : B.only.ids[id] !== undefined ? B.only.ids[id] : u.x4 === 'vessels' && s === 'veins' ? 0 : B.only.sys[s]; if (!o || s === 'inner' || u.men || u.grp === 'br' && !this.brainArt4 && !B.only.ids[id] && !sd) return false; if (id === 'hepatic_artery' && B.only.ids[id] === 1 && /^(Right|Left|Common|Proper)/.test(u.bn || '')) return true; if (s === 'organs' && !B.only.ids[id]) return false; if ((id === 'superior_vena_cava' && this.org && !(this.lit4 && this.lit4.includes(id))) || id === 'pulmonary_vessels') return false; return !(u.x4 === 'vessels' && /Segmental arteries|liver segment|caudate|^(Right|Left) hepatic artery/.test(u.bn || '')); }
    if (s === 'meninges' || s === 'inner' || s === 'ventricles' || u.x4 === 'inside') return false;
    if (id === 'heart_valves' || id === 'papillary_muscles' || id === 'conduction_system') return false;                     // seen when the heart is opened
    if (id === 'psoas_major') return !!B.sys.muscles && !this.mus4;
    if (u.id === 'superior_vena_cava' && this.org) return false;                                                            // the organ file has the same vessel
    if (s === 'fill') return !!B.sys.brain && this.fillNow;
    if (s === 'wm' && this.fillNow) return false;
    if (s === 'cortex' || s === 'brain' || s === 'wm') { if (!B.sys.brain) return false; const o = this.headOpen4; return s === 'cortex' ? true : s === 'brain' ? o || (this.info[id] || {}).lobe !== 'basal ganglia' : o; }
    if (s === 'glands') return !!B.sys.glands || u.skull === 'gland' && !!B.sys.muscles;
    if (s === 'eyes') return !!(B.sys.organs || B.sys.muscles);
    if (s === 'organs') { if (id === 'diaphragm') return !!B.sys.muscles || !!B.sys.organs && B.sys.organs > 1; return !!B.sys.organs || (!!B.sys.glands && (id === 'adrenal' || id === 'pancreas')) || (!!B.sys.arteries && (id === 'heart' || id === 'great_vessels' || id === 'kidney')); }
    if (s === 'arteries' && u.grp === 'br') return !!B.sys.arteries && this.headOpen4;
    if (id === 'pulmonary_vessels') return !!B.sys.organs && B.lungs;
    if (id === 'pial_arteries') return false;
    if (u.skull === 'nerve' || (this.info[id] || {}).lobe === 'cranial nerves') return !!B.sys.nerves;
    if (u.x4 === 'vessels' && /Segmental arteries|liver segment|caudate|branch(es)? of the portal|hepatic vein|^(Right|Left) hepatic artery/.test(u.bn || '')) return false;   // inside the organs
    return !!B.sys[s];
  };
  // what lies inside the closed, solid skull cannot be seen: not drawing it saves almost half of the work
  P.cullHead = function (hasF, S) {
    if (!this.bm4 || this.dive4 || this.take4 || hasF || S.bones !== 2 || this.headOpen4 || this.bm4.only || (this.off4 && this.off4.size) || !this.meshes.some(m => m.visible && m.userData.skull === 'bone')) return;
    if (!this.cxBox) { this.cxBox = this.boxOf(m => m.userData.sys === 'cortex'); if (this.cxBox.isEmpty()) { this.cxBox = null; return; } }
    for (const m of this.meshes) { const u = m.userData; if (!m.visible || u.skull || u.body || u.soft) continue; let hide = u.sys === 'cortex' || u.sys === 'brain';
      if (!hide && !/ophthal|optic|olfact|facial|supraorb|ethmoid|angular|_cn|nerve[1-6]$/.test(u.id) && (u.sys === 'arteries' || u.sys === 'veins' || u.sys === 'nerves')) { const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); hide = this.cxBox.containsBox(g.boundingBox); }
      if (hide) m.visible = false; }
  };
  P.applyBody = function () {
    const foc = this.focus, keys = Object.keys(foc), hasF = keys.length > 0, soft = this.softFocus && !this.dive4, dark = document.documentElement.getAttribute('data-theme') === 'dark', sel = this.sel, dv = this.dive4, S = this.bm4 ? this.bm4.sys : {};
    this.fillNow = this.fillOn(); this.setTrim(); const tk = this.take4 && this.tkSel;
    const goneCx = !!this.off4 && [...this.off4].some(([k, o]) => /^(lobe:|id:cerebell|id:vermis)/.test(k) && (o.gone || (o.to && o.to.length() > 1)));
    this.headOpen4 = goneCx || S.bones < 2 || (!!this.off4 && [...this.off4].some(([k, o]) => k.startsWith('id:skull') && (o.gone || (o.to && o.to.length() > 1)))) || !!(this.bm4 && !S.bones);
    const segs = dv && dv.spec.seg ? this.meshes.filter(M(dv.spec.seg)) : null, selOrg = hasF && keys.some(k => (this.info[k.split('@')[0]] || {}).organ);
    for (const m of this.meshes) {
      const u = m.userData, id = u.id, mat = m.material, inf = this.info[id] || {}, f = foc[id + '@' + u.side] || foc[id]; if (!u.sys) this.classify(m); const s = u.sys;
      const gone = this.isGone(m); let on = !gone && this.on4(m), op = 1, col = null, cut = null, sup = mat.userData.selAmp;
      if (!dv && f && !gone && !on && s !== 'inner') on = !(id === 'heart_valves' || id === 'papillary_muscles' || id === 'conduction_system') || !this.byId.heart; if (!dv && f && s === 'inner') on = !gone;
      if (u.men) on = !!f && !gone; if (s === 'wm' && !dv) on = !gone && !this.fillNow && !!(f || (this.bm4 && S.brain && goneCx && this.bm4.reg.includes('h'))); if (inf.lobe === 'ventricles' && !f) on = false;
      if (dv && on) { const r = dv.on(m); op = r[1]; col = r[2]; if (r[3] && dv.plane) cut = [dv.plane]; }
      m.visible = on; mat.clippingPlanes = cut || []; mat.clipIntersection = false; if (sup) sup.value = 0; mat.emissive && mat.emissive.set('#000000');
      if (!on) { mat.needsUpdate = true; continue; }
      // natural colour
      const c = mat.userData.col || (s === 'bones' ? (u.skull && H.SKULL_COL[u.skull]) || (u.spine === 'disc' ? '#c9dbe2' : u.spine === 'cartilage' || u.skull === 'cartilage' ? '#bcd4dd' : H.BONE_COL) : u.soft ? H.SOFT_COL[u.soft] || H.SOFT_COL.muscle : u.vein ? H.VEIN_COL[u.vein] || '#3a5ea8' : s === 'eyes' && H.SKULL_COL[u.skull] ? H.SKULL_COL[u.skull] : s === 'muscles' ? '#a8443a' : inf.tint || '#bbbbbb');
      mat.color.set(col || c); if (s === 'bones' && (u.spine === 'bone' || u.skull === 'bone')) mat.color.lerp(H.BONE_W, 0.45);
      if (s === 'nerves' && u.id !== 'spinal_cord') mat.color.set(dark ? '#f0c04a' : '#dc9a17');
      if (segs && segs.includes(m)) mat.color.set(SEG[segs.indexOf(m) % SEG.length]);
      if (!dv && this.bm4 && this.bm4.only) { const o = this.bm4.only; const sd = o.ids[id + '@' + u.side]; op = sd !== undefined ? sd : o.ids[id] !== undefined ? o.ids[id] : o.sys[s] || op; if (id === 'heart' && op < 1) op = mat.userData.organ === 'cor' || u.mat === 'cor' ? 1 : u.mat === 'cvein' ? 0.4 : Math.min(op, 0.28); }
      else if (!dv && s === 'bones' && S.bones === 1) op = NOTE.boneGhost; if (!dv && s === 'cortex' && this.cortexMode === 1) op = 0.22;
      if (!dv && S.glands && !S.muscles && S.bones !== 2 && this.bm4 && !this.bm4.only && !hasF && (s === 'cortex' || s === 'brain')) op = s === 'cortex' ? 0.16 : 0.12;   // the pituitary and pineal gland lie inside
      if (hasF && !dv) {
        if (f) { op = 1; if (s === 'organs' || s === 'muscles' || s === 'glands' || soft) { mat.color.lerp(new THREE.Color(f), id === sel ? (soft ? 0.22 : 0.12) : 0.3); } else mat.color.set(f);
          if (id === sel && mat.emissive) { mat.emissive.set(s === 'organs' || s === 'glands' ? '#000000' : f); mat.emissiveIntensity = 0.16; if (sup) sup.value = reduce() ? 0 : 1; } }
        else if (!soft) { if (s === 'muscles' || (selOrg && s === 'organs' && !(sel === 'heart' && id === 'great_vessels'))) { m.visible = false; } else op = s === 'bones' ? 0.09 : s === 'cortex' || s === 'brain' ? 0.08 : selOrg && sel === 'heart' && (id === 'great_vessels' || id === 'aortic_arch') ? 1 : 0.07; }
      } else if (dv && id === sel && f && sup) sup.value = 0;
      if (dv && dv.pick && dv.pick === m.uuid) { mat.emissive.set('#ffb020'); mat.emissiveIntensity = 0.22; }
      if (this.pick4 && this.pick4 === m.uuid && !dv) { mat.emissive.set('#ffb020'); mat.emissiveIntensity = 0.2; }
      if (tk && mat.emissive && this.keyOf(m) === tk) { mat.emissive.set(TKC); mat.emissiveIntensity = 0.3; }
      if (mat.userData.glass) op = Math.min(op, u.skull === 'cornea' ? 0.28 : s === 'muscles' ? 0.85 : mat.userData.glass);
      mat.opacity = op; mat.transparent = op < 1; mat.depthWrite = op >= 1; m.renderOrder = op < 1 ? (op < 0.3 ? 4 : 3) : 1; mat.needsUpdate = true;
    }
    if (this.noCull !== true) this.cullHead(hasF, S);
    if (hasF && !this.fSig && !dv && this.bm4) this.frame4();   // the chosen part has just been loaded
    if (this.fibs) for (const m of this.meshes) if (m.userData.fib) m.userData.fib.userData.tgt = 0;
  };
  P.after4 = function () {   // particles in these modes
    if (!this.pfx) return; const on = this.flowOn !== false && !reduce(), dv = this.dive4, set = (k, v) => { if (this.pfx[k]) this.pfx[k].tgt = on && v ? 1 : 0; }, moved = !!this.off4 && this.off4.size > 0;
    const S = this.bm4 ? this.bm4.sys : {}, clear = !dv && !S.muscles && !moved && !Object.keys(this.focus).length;
    set('art_body', clear && S.arteries && !this.bm4.only && /t/.test(this.bm4.reg) && /l/.test(this.bm4.reg) && /a/.test(this.bm4.reg)); set('art_main', clear && !this.bm4.only && S.arteries && this.bm4.reg.includes('h') && !S.brain); set('art_br', false); set('vein', clear && S.veins && this.bm4.reg.includes('h') && S.bones < 2); set('csf', false); set('csf_spinal', false);
    set('hblue', dv && dv.spec.flow); set('hred', dv && dv.spec.flow);
  };
  installClinic(Brain, H); installPlay(Brain);
}
