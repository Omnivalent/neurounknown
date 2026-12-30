// NeuroUnknown 3D viewer, version 4.0: tests of the heart and the nervous system shown on the body (electrodes, stethoscope points,
// ultrasound windows, catheter routes, punctures, ways of endoscopes). The positions come from assets/data/clinic3d.json
// (src/neurounknown/clinic3d.py and clinic_more3d.py).
import * as THREE from 'three';

const V3 = a => new THREE.Vector3(a[0], a[2], -a[1]);
// what is on show in each test: regions, and the opacity of single structures and of whole systems
export const SCENES = {
  ecg: { reg: 'ta', only: { ids: { heart: 1, great_vessels: 1 }, sys: { bones: 1 } }, box: [[-150, -410, -110], [150, -175, 90]] },
  limb: { reg: 'htal', only: { ids: { heart: 1, great_vessels: 1 }, sys: { bones: 1 } } },
  aus: { reg: 't', only: { ids: { heart: 1, great_vessels: 1, scapula: 0, vagal_trunks: 0 }, sys: { bones: 1 } }, box: [[-135, -400, -110], [135, -190, 90]] },
  art: { reg: 'htal', only: { ids: { heart: 0.5, great_vessels: 0.14 }, sys: { bones: 0.13, arteries: 0.34 } } },
  vein: { reg: 'htal', only: { ids: { heart: 0.2, great_vessels: 0.3, inferior_vena_cava: 0.36, iliac_veins: 0.36, deep_leg_veins: 0.3, internal_jugular_vein: 0.36, brachiocephalic_vein: 0.36, subclavian_vein: 0.36, superior_vena_cava: 0 }, sys: { bones: 0.13 } } }
};
// v4.2 scenes of the other tests. box: [x from, x to, y from, y to, z from, z to] in the axes of the model; dir: where the viewer stands
const GI = { oesophagus: 1, stomach: 1, liver: 0.16, pancreas: 0.5, spleen: 0.3, small_bowel: 0.12, large_bowel: 0.14 };
const VEINS_L = { deep_leg_veins: 1, saphenous_veins: 0.4, iliac_veins: 0.8, femoral_artery: 0.6, popliteal_artery: 0.6 };
export const MAPS = {
  back: { reg: 't', ids: { hip_bone: 1, sacrum: 1, coccyx: 1 }, sys: { bones: 0 }, skin: 'lp_skin', clin: { lp_bone: 1, lp_disc: 1, lp_sac: 0.36, lp_cord: 1, lp_root: 1 }, box: [-125, 125, -140, 40, -675, -455], dir: [0, 0.02, 1] },
  neck: { reg: 'ht', ids: { common_carotid: 1, ica_cervical: 1, eca: 1, vertebral_artery_v1v3: 1, internal_jugular_vein: 0.22, brachiocephalic_trunk: 0.6, aortic_arch: 0.4, subclavian_artery: 0.4, larynx_cart: 0.5, hyoid: 0.5 }, sys: { bones: 0.22 }, load: { arteries: 2, veins: 2 }, box: [-45, 78, -70, 50, -208, -92], dir: [-0.35, 0.05, -1] },
  temple: { reg: 'h', ids: { ica: 1, ica_cervical: 1, mca_m1: 1, mca_m2: 1, aca_a1: 1, aca_a2: 1, acom: 1, pcom: 1, pca_p1: 1, pca_p2: 1, basilar: 1, vertebral: 1, skull: 0.2, mandible: 0.15 }, sys: { bones: 0.15 }, load: { arteries: 2 }, box: [-85, 100, -118, 95, -110, 95], dir: [0.8, 0.16, -0.5] },
  arm: { reg: 'a', ids: { median_nerve: 1, ulnar_nerve: 0.5, radial_nerve: 0.35, brachial_plexus: 1, muscles_hand: 0.45 }, sys: { bones: 0.3 }, load: { nerves: 2, muscles: 2 }, box: [90, 225, -60, 60, -830, -430], dir: [0.12, 0.02, -1] },
  belly: { reg: 't', ids: { liver: 1, kidney: 1, adrenal: 1, spleen: 1, pancreas: 1, stomach: 0.2, bladder: 1, large_bowel: 0.1, small_bowel: 0.1, abdominal_aorta: 1, inferior_vena_cava: 1 }, sys: { bones: 0.13 }, load: { arteries: 2, veins: 2 }, box: [-150, 150, -120, 150, -720, -325], dir: [-0.12, 0.05, -1] },
  legs: { reg: 'tl', ids: VEINS_L, sys: { bones: 0.2 }, load: { veins: 2, arteries: 2 }, box: [-130, 130, -60, 70, -1500, -560], dir: [0.3, 0.04, -1] },
  legart: { reg: 'tal', ids: { heart: 0.6 }, sys: { bones: 0.14, arteries: 0.9 }, load: { arteries: 2 }, box: [-200, 200, -60, 70, -1500, -200], dir: [-0.2, 0.03, -1] },
  lungs: { reg: 't', ids: { lung: 0.6, airways: 0.8, diaphragm: 0.4 }, sys: { bones: 0.35 }, box: [-150, 150, -110, 100, -410, -165], dir: [0.45, 0.04, -1] },
  gut: { reg: 'ht', ids: GI, sys: { bones: 0.1 }, box: [-110, 125, -90, 110, -565, -60], dir: [-0.35, 0.03, -1] },
  bile: { reg: 't', ids: Object.assign({}, GI, { bile_ducts: 1, pancreatic_duct: 1, stomach: 0.35, pancreas: 0.35 }), sys: { bones: 0.08 }, load: { inside: 1 }, box: [-90, 105, -60, 90, -540, -340], dir: [-0.1, 0.02, -1] },
  bowel: { reg: 't', ids: { large_bowel: 0.55, small_bowel: 0.1 }, sys: { bones: 0.16 }, box: [-125, 135, -85, 95, -765, -430], dir: [0.1, 0.02, -1] },
  gland: { reg: 'ht', ids: { common_carotid: 1, internal_jugular_vein: 0.5, airways: 0.9, larynx_cart: 1, hyoid: 1 }, sys: { bones: 0.14 }, load: { arteries: 2, veins: 2 }, clin: { thyroid: 1 }, box: [-60, 60, -60, 60, -215, -95], dir: [0.3, 0.06, -1] },
  adrenals: { reg: 't', ids: { adrenal: 1, kidney: 0.5, abdominal_aorta: 0.8, inferior_vena_cava: 0.6, renal_artery: 0.8 }, sys: { bones: 0.18 }, load: { arteries: 2, veins: 2 }, box: [-95, 95, -60, 40, -560, -395], dir: [0.15, 0.05, -1] },
  metab: { reg: 't', ids: { pancreas: 1, liver: 0.3, kidney: 0.6, stomach: 0.14, abdominal_aorta: 0.6 }, sys: { bones: 0.14 }, load: { arteries: 2 }, box: [-115, 115, -60, 90, -565, -345], dir: [-0.05, 0.05, -1] },
  petro: { reg: 'htl', ids: { inferior_petrosal_sinus: 1, superior_petrosal_sinus: 0.6, internal_jugular_vein: 0.5, superior_vena_cava: 0.5, heart: 0.2, great_vessels: 0.25, inferior_vena_cava: 0.4, iliac_veins: 0.4, deep_leg_veins: 0.35, brachiocephalic_vein: 0.5, kidney: 0.5, adrenal: 1 }, sys: { bones: 0.13 }, load: { veins: 2 } },
  frame: { reg: 'tl', ids: {}, sys: { bones: 1 }, box: [-150, 150, -110, 70, -760, -430], dir: [0.25, 0.04, -1] },
  urine: { reg: 't', ids: { kidney: 1, bladder: 1, abdominal_aorta: 0.8, common_iliac_artery: 0.8, external_iliac_artery: 0.8, inferior_vena_cava: 0.35, renal_artery: 0.8 }, sys: { bones: 0.16 }, load: { arteries: 2, veins: 2 }, clin: { ureter: 1, prostate: 0.9, urethra: 0.8 }, box: [-115, 115, -60, 100, -750, -420], dir: [0.12, 0.05, -1] },
  flank: { reg: 't', ids: { kidney: 1, spleen: 0.5, lung: 0.25, large_bowel: 0.12 }, sys: { bones: 1 }, clin: { ureter: 0.8 }, box: [-135, 135, -130, 40, -640, -370], dir: [-0.25, 0.05, 1] },
  pelvis: { reg: 't', ids: { bladder: 0.55, large_bowel: 0.3 }, sys: { bones: 0.22 }, clin: { prostate: 1, seminal_vesicle: 1, urethra: 1, ureter: 0.8 }, box: [-75, 75, -95, 95, -760, -610], dir: [1, 0.12, -0.35] },
  chest: { reg: 'ht', ids: { airways: 1, lung: 0.14, great_vessels: 0.35, aortic_arch: 0.5, oesophagus: 0.4, larynx_cart: 0.6 }, sys: { bones: 0.1 }, load: { arteries: 2 }, box: [-110, 110, -90, 110, -395, -45], dir: [0.15, 0.03, -1] },
  whole: { reg: 'htal', ids: { heart: 1, liver: 1, kidney: 1, bladder: 1, spleen: 0.6, lung: 0.2, large_bowel: 0.22, stomach: 0.4, pancreas: 0.8 }, sys: { bones: 0.2, brain: 1, cortex: 1 }, load: { brain: 2 }, box: [-190, 190, -110, 95, -760, 100], dir: [-0.15, 0.03, -1] },
  trunk: { reg: 'ht', ids: { lung: 0.8, large_bowel: 0.75, pancreas: 1, liver: 0.55, stomach: 0.18, bladder: 0.7, airways: 0.6 }, sys: { bones: 0.14 }, clin: { prostate: 1, thyroid: 1 }, box: [-150, 150, -100, 110, -745, -95], dir: [-0.12, 0.03, -1] },
  breast: { reg: 'ta', ids: { scapula: 0.3, subclavian_vein: 0.7, arm_veins: 0.6 }, sys: { bones: 0.4 }, load: { veins: 2 }, box: [-200, 60, -70, 110, -400, -180], dir: [0, 0.04, -1] },
  // v4.7 scenes of the procedures
  hsurg: { reg: 't', ids: { heart: 1, great_vessels: 1, aortic_arch: 1 }, sys: { bones: 0.1 }, load: { arteries: 2 }, box: [-88, 62, -90, 60, -375, -205], dir: [-0.4, 0.05, -1] },
  hinside: { reg: 't', ids: { heart: 0.24, great_vessels: 0.2, heart_valves: 1, aortic_arch: 0.3 }, sys: { bones: 0.08 }, load: { arteries: 2, inside: 1 }, box: [-80, 62, -90, 50, -365, -215], dir: [-0.4, 0.05, -1] },
  hvein: { reg: 'htal', ids: { heart: 0.24, great_vessels: 0.26, inferior_vena_cava: 0.36, iliac_veins: 0.36, deep_leg_veins: 0.3, internal_jugular_vein: 0.36, brachiocephalic_vein: 0.36, subclavian_vein: 0.36 }, sys: { bones: 0.13 }, load: { veins: 2 } },
  hlead: { reg: 'ta', ids: { heart: 0.24, great_vessels: 0.2, brachiocephalic_vein: 0.4, subclavian_vein: 0.4, internal_jugular_vein: 0.2, arm_veins: 0.12 }, sys: { bones: 0.16 }, load: { veins: 2 }, box: [-160, 80, -80, 70, -385, -165], dir: [-0.25, 0.04, -1] },
  hart: { reg: 'htal', ids: { heart: 0.4, great_vessels: 0.14 }, sys: { bones: 0.13, arteries: 0.34 }, load: { arteries: 2 } },
  aorta: { reg: 't', ids: { heart: 0.6, aortic_arch: 1, thoracic_aorta: 1, abdominal_aorta: 1, brachiocephalic_trunk: 1, common_carotid: 1, subclavian_artery: 1, coeliac_trunk: 1, superior_mesenteric_artery: 1, renal_artery: 1, common_iliac_artery: 1, great_vessels: 0.25 }, sys: { bones: 0.12 }, load: { arteries: 2 }, box: [-95, 95, -110, 60, -470, -175], dir: [0.5, 0.04, -1] },
  bone: { reg: 'h', ids: { skull: 0.5, mandible: 0.35, teeth: 0.3 }, sys: { bones: 0.4, brain: 1, cortex: 1 }, load: { brain: 2 }, box: [-60, 90, -105, 95, -70, 95], dir: [1, 0.35, -0.5] },
  deep: { reg: 'h', ids: { skull: 0.09, mandible: 0.05, stn: 1, lateral_ventricles: 0.8, third_ventricle: 0.7, thalamus: 0.3, sn: 0.6, brainstem: 0.4 }, sys: { bones: 0.06, cortex: 0.055, brain: 0.05 }, load: { brain: 2 }, box: [-80, 80, -95, 95, -50, 105], dir: [0.75, 0.3, -0.7] },
  temporal: { reg: 'h', ids: { skull: 0.1, mandible: 0.06, hippocampus: 1, amygdala: 1, temporal_pole: 0.7, entorhinal: 0.8, parahippocampal: 0.6 }, sys: { bones: 0.08, cortex: 0.13, brain: 0.08 }, load: { brain: 2 }, box: [-60, 80, -95, 80, -60, 80], dir: [1, 0.12, -0.45] },
  shunt: { reg: 'ht', ids: { skull: 0.2, mandible: 0.14, lateral_ventricles: 1, liver: 0.3, stomach: 0.3, small_bowel: 0.3, large_bowel: 0.25 }, sys: { bones: 0.16, cortex: 0.1, brain: 0.08 }, load: { brain: 2 }, box: [-110, 115, -100, 110, -600, 100], dir: [0.45, 0.04, -1] },
  circle: { reg: 'h', ids: { ica: 1, mca_m1: 1, mca_m2: 1, aca_a1: 1, aca_a2: 1, acom: 1, pcom: 1, pca_p1: 1, pca_p2: 1, basilar: 1, vertebral: 1, supcereb: 1, skull: 0.07, mandible: 0.03 }, sys: { bones: 0.06 }, load: { arteries: 2 }, box: [-48, 48, -45, 48, -50, 28], dir: [0.35, 0.28, -1] },
  neuroart: { reg: 'htal', ids: { ica: 1, ica_cervical: 1, mca_m1: 1, mca_m2: 1, mca_m3: 0.7, aca_a1: 1, aca_a2: 1, acom: 1, pca_p1: 1, pca_p2: 1, basilar: 1, heart: 0.4, skull: 0.12, mandible: 0.08 }, sys: { bones: 0.12, arteries: 0.34 }, load: { arteries: 2 } },
  sella: { reg: 'h', ids: { pituitary: 1, optic_chiasm: 1, ica: 1, skull: 0.24, mandible: 0.14, teeth: 0.14 }, sys: { bones: 0.2, cortex: 0.07, brain: 0.05 }, load: { brain: 2, arteries: 2, glands: 2 }, box: [-40, 50, -45, 118, -80, 25], dir: [1, 0.12, -0.3] },
  lumbar: { reg: 't', ids: { dural_sac: 0.9, sn_L4: 1, sn_L5: 1, sn_S1: 1, vert_L3: 0.3, vert_L4: 0.3, vert_L5: 0.3, disc_L3_L4: 0.9, disc_L4_L5: 0.9, disc_L5_S1: 0.9, sacrum: 0.3, hip_bone: 0.14 }, sys: { bones: 0.1 }, load: { nerves: 2 }, box: [-45, 50, -90, 20, -615, -535], dir: [0.6, 0.12, 1] },
  neckspine: { reg: 'h', ids: { spinal_cord: 1, dural_sac: 0.25, sn_C5: 1, sn_C6: 1, sn_C7: 1, disc_C4_C5: 1, disc_C5_C6: 1, disc_C6_C7: 1, vert_C3: 0.45, vert_C4: 0.45, vert_C5: 0.45, vert_C6: 0.45, vert_C7: 0.45 }, sys: { bones: 0.12 }, load: { nerves: 2 }, box: [-45, 45, -80, 25, -190, -85], dir: [1, 0.12, -0.45] },
  angle: { reg: 'h', ids: { skull: 0.22, mandible: 0.05, pons: 1, medulla: 1, midbrain: 1, cerebellum: 0.35, vermis: 0.35, supcereb: 1, aica: 1, basilar: 1, vertebral: 1, nerve5: 1, nerve7: 1, nerve8: 1, cn5: 1 }, sys: { bones: 0.15 }, load: { brain: 2, arteries: 2, nerves: 2 }, box: [-35, 85, -85, 25, -75, 5], dir: [1, 0.25, 0.75] },
  airway: { reg: 'ht', ids: { airways: 1, larynx_cart: 0.85, hyoid: 0.7, thyroid: 0.8, m_tongue: 0.5, m_pharynx: 0.25, mandible: 0.3, teeth: 0.6, skull: 0.12, oesophagus: 0.3, common_carotid: 0.5 }, sys: { bones: 0.14 }, load: { arteries: 2, glands: 2 }, box: [-55, 60, -75, 100, -245, -35], dir: [0.8, 0.08, -0.7] },
  line: { reg: 'htal', ids: { heart: 0.3, great_vessels: 0.25, internal_jugular_vein: 0.7, brachiocephalic_vein: 0.7, subclavian_vein: 0.7, iliac_veins: 0.6, deep_leg_veins: 0.5, inferior_vena_cava: 0.4, common_carotid: 0.5 }, sys: { bones: 0.16 }, load: { veins: 2, arteries: 2 }, box: [-95, 120, -70, 70, -340, -95], dir: [0.2, 0.04, -1] },
  side: { reg: 'ta', ids: { lung: 0.5, diaphragm: 0.6, heart: 0.5, liver: 0.35 }, sys: { bones: 0.7 }, box: [-60, 165, -90, 90, -420, -190], dir: [1, 0.05, -0.55] },
  tamp: { reg: 't', ids: { heart: 0.9, great_vessels: 0.7, liver: 0.35, lung: 0.12 }, sys: { bones: 0.35 }, box: [-110, 100, -70, 110, -430, -220], dir: [0.55, 0.05, -1] },
  belly2: { reg: 't', ids: { large_bowel: 0.8, small_bowel: 0.3, liver: 0.3, stomach: 0.2, bladder: 0.5 }, sys: { bones: 0.18 }, box: [-135, 135, -70, 115, -690, -400], dir: [0.12, 0.05, -1] },
  gall: { reg: 't', ids: { liver: 0.35, bile_ducts: 1, pancreas: 0.5, stomach: 0.3, small_bowel: 0.12, large_bowel: 0.12 }, sys: { bones: 0.1 }, load: { inside: 1 }, box: [-70, 110, -60, 105, -545, -375], dir: [-0.1, 0.02, -1] },
  groin: { reg: 'tl', ids: { external_iliac_artery: 1, femoral_artery: 1, iliac_veins: 0.8, deep_leg_veins: 0.8, chest_wall_arteries: 1, testicular_vessels: 1, bladder: 0.3 }, sys: { bones: 0.55 }, load: { arteries: 2, veins: 2 }, box: [0, 130, -30, 80, -715, -580], dir: [0.12, 0.05, -1] },
  stomach: { reg: 't', ids: { stomach: 0.9, oesophagus: 1, liver: 0.08, pancreas: 0.3, spleen: 0.4, small_bowel: 0.3 }, sys: { bones: 0.08 }, box: [-85, 60, -50, 95, -510, -375], dir: [-0.15, 0.03, -1] },
  thyroid: { reg: 'ht', ids: { thyroid: 0.75, parathyroid: 1, nerve10: 1, airways: 0.9, larynx_cart: 1, hyoid: 1, common_carotid: 1, internal_jugular_vein: 0.35, superior_thyroid: 1 }, sys: { bones: 0.12 }, load: { arteries: 2, veins: 2, glands: 2, nerves: 2 }, box: [-55, 55, -60, 50, -215, -105], dir: [-0.35, 0.06, -1] },
  iliac: { reg: 'tl', ids: { kidney: 1, abdominal_aorta: 1, common_iliac_artery: 1, external_iliac_artery: 1, internal_iliac_artery: 0.8, iliac_veins: 0.8, inferior_vena_cava: 0.7, renal_artery: 1, bladder: 0.8 }, sys: { bones: 0.22 }, load: { arteries: 2, veins: 2 }, box: [-125, 135, -80, 90, -715, -420], dir: [0.1, 0.05, -1] },
  aaa: { reg: 'tl', ids: { kidney: 0.7, abdominal_aorta: 0.45, common_iliac_artery: 0.45, external_iliac_artery: 0.6, internal_iliac_artery: 0.8, renal_artery: 1, superior_mesenteric_artery: 1, coeliac_trunk: 1, femoral_artery: 0.6 }, sys: { bones: 0.16 }, load: { arteries: 2 }, box: [-110, 115, -80, 60, -700, -430], dir: [0.12, 0.05, -1] },
  hip: { reg: 'tl', ids: { femur: 0.34, hip_bone: 0.4, sacrum: 0.4, sciatic_nerve: 0.9, femoral_artery: 0.7 }, sys: { bones: 0.3 }, load: { nerves: 2, arteries: 2 }, box: [0, 165, -75, 70, -850, -585], dir: [0.12, 0.04, -1] }
};
// v4.26 the vessel each step runs through (checked against the geometry of the model); a step without an entry lights nothing
const LEG = [['femoral_artery@R', 'external_iliac_artery@R'], ['common_iliac_artery@R'], ['abdominal_aorta'], ['thoracic_aorta']], LEGV = [['iliac_veins@R', 'deep_leg_veins@R'], ['iliac_veins@R'], ['inferior_vena_cava']];
const NECK = LEG.concat([['aortic_arch'], ['brachiocephalic_trunk'], ['common_carotid@R'], ['ica_cervical@R']]), NV = ['internal_jugular_vein@R', 'brachiocephalic_vein@R', 'superior_vena_cava'].map(x => [x]);
const STEPV = {
  femoral: LEG.concat([['aortic_arch']]), tavi: LEG.concat([['aortic_arch']]), evar: LEG.slice(0, 3), radial: [['radial_artery@R'], ['subclavian_artery@R'], ['brachiocephalic_trunk'], ['aortic_arch']],
  // the last entry has no way of its own: the dye fills the branches
  cerebral: NECK.concat([['ica_cervical@R', 'ica@R', 'mca_m1@R', 'mca_m2@R', 'mca_m3@R', 'mca_m4@R', 'aca_a1@R', 'aca_a2@R', 'callosomarginal@R']]), thromb: NECK.concat([['ica@R'], ['mca_m1@R']]), coil: NECK.concat([['ica@R'], ['aca_a1@R', 'acom']]),
  jugular: NV, cvc: NV, femoral_vein: LEGV, teer: LEGV, ablation: LEGV, petrosal: LEGV.concat([['superior_vena_cava'], ['internal_jugular_vein@R'], ['inferior_petrosal_sinus@R']]), pacer: [['subclavian_vein@L'], ['brachiocephalic_vein@L'], ['superior_vena_cava']], lima: [['chest_wall_arteries@L']]
};
const HEARTR = { radial: 1, femoral: 1, jugular: 1, femoral_vein: 1, tavi: 1, teer: 1, ablation: 1 };
export const LEAD_DEG = { I: 0, II: 60, III: 120, aVR: -150, aVL: -30, aVF: 90 };

export function installClinic(Brain, H) {
  const P = Brain.prototype, reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const badge = (txt, col, fg, big) => { const c = document.createElement('canvas'), n = 128; c.width = c.height = n; const x = c.getContext('2d'); x.beginPath(); x.arc(64, 64, 56, 0, 7); x.fillStyle = col; x.fill(); x.lineWidth = big ? 12 : 7; x.strokeStyle = big ? '#ffffff' : 'rgba(255,255,255,.92)'; x.stroke(); if (big) { x.beginPath(); x.arc(64, 64, 62, 0, 7); x.lineWidth = 4; x.strokeStyle = '#111827'; x.stroke(); }
    x.fillStyle = fg; x.font = `800 ${txt.length > 2 ? 40 : txt.length > 1 ? 52 : 62}px system-ui,Segoe UI,Arial,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 64, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const free = o => o.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) { if (q.material.map) q.material.map.dispose(); q.material.dispose(); } });

  // list: [{id, p: [x, y, z], t: text on the badge, c: colour, fg}]; sel: id of the chosen one
  P.setMarks = function (list, sel, size, through) {
    if (this.marks4) { this.group.remove(this.marks4); free(this.marks4); this.marks4 = null; } this.dirty = true; if (!list || !list.length) return;
    const G = this.marks4 = new THREE.Group();
    for (const q of list) { const on = q.id === sel, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: badge(q.t, q.c, q.fg || '#fff', on), transparent: true, depthWrite: false, depthTest: !through, toneMapped: false })), r = (size || 17) * (on ? 1.35 : 1); s.scale.set(r, r, 1); s.position.copy(V3(q.p)); s.renderOrder = through ? 12 : 8; s.userData.mark = q.id; G.add(s); }
    this.group.add(G);
  };
  // an arrow through the heart: the direction a lead of the ECG looks along
  P.setAxis = function (from, to, col) {
    if (this.axis4) { this.group.remove(this.axis4); free(this.axis4); this.axis4 = null; } this.dirty = true; if (!from) return;
    const a = V3(from), b = V3(to), d = b.clone().sub(a), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), M = new THREE.MeshBasicMaterial({ color: col || '#111827', transparent: true, opacity: 0.92, depthTest: false }), G = this.axis4 = new THREE.Group();
    const s = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, L - 14, 12), M), h = new THREE.Mesh(new THREE.ConeGeometry(6, 16, 20), M); s.position.copy(a).addScaledVector(d, (L - 14) / 2); h.position.copy(a).addScaledVector(d, L - 8); for (const o of [s, h]) { o.quaternion.copy(q); o.renderOrder = 7; G.add(o); } this.group.add(G);
  };

  P.setLeadAxis = function (n) { const c = this.clin.pts.lv, a = LEAD_DEG[n] * Math.PI / 180, d = [-Math.cos(a), 0, -Math.sin(a)], q = k => c.map((x, i) => x + d[i] * k); this.setAxis(q(-120), q(150), '#d98a00'); this.closeUp(true); };
  // limb leads: from the whole body to the chest and back
  P.closeUp = function (on) { this.wantClose = !!on; if (!!this.close4 === !!on || !this.bm4) return; this.close4 = !!on; if (on) { const B = SCENES.ecg.box; this.flyBox(new THREE.Box3(new THREE.Vector3(...B[0]), new THREE.Vector3(...B[1])), [-0.05, 0.02, -1], 900); } else this.frameBody(900); };

  P.setClinic = function (kind, opt) {
    opt = opt || {}; const key = kind ? kind + JSON.stringify(opt) : null; this.clinKey = key; this.endClinic();
    if (!kind) { this.setDive(null); return this.setBody(null); }
    return this.ensureClinic().then(() => { if (this.disposed || this.clinKey !== key || !this.clin) return;
      if (kind === 'cond') return this.setBody({ reg: 't', sys: { organs: 2 } }, true).then(() => this.setDive('heart', 'conduction'));
      if (kind === 'echo') return this.setBody({ reg: 't', sys: { organs: 2 } }, true).then(() => this.setDive('heart', 'echo_' + (opt.win || 'plax')));
      if (kind === 'map') return this.startMap(opt, key);
      const S = SCENES[kind === 'cath' ? (opt.vein ? 'vein' : 'art') : kind === 'ecg' && opt.limb ? 'limb' : kind], sys = S.only.sys, had = this.dive4; if (had) { this.endDive(); this.dive4 = null; }
      const same = this.clinScene === S && this.bm4; this.clinScene = S;
      return this.setBody({ reg: S.reg, sys: { bones: 2, organs: 2, arteries: kind === 'cath' && !opt.vein ? 2 : 0, veins: kind === 'cath' && opt.vein ? 2 : 0, nerves: sys.nerves ? 2 : 0 }, only: S.only }, true).then(() => { if (this.clinKey !== key) return;
        if (!same || opt.fly) { if (S.box) this.flyBox(new THREE.Box3(new THREE.Vector3(...S.box[0]), new THREE.Vector3(...S.box[1])), kind === 'aus' ? [-0.12, 0.06, -1] : [-0.42, 0.06, -1]); else if (kind !== 'cath') { this.close4 = false; if (this.wantClose) this.closeUp(true); else this.frameBody(); } }
        if (kind === 'cath') this.startCath(opt.route); });
    });
  };
  P.endClinic = function () { this.need4 = null; this.scopeR = 0; this.setSkin(0); if (this.clin4) for (const m of this.clin4.children) m.visible = false; if (this.map4) { this.group.remove(this.map4); free(this.map4); this.map4 = null; } this.close4 = this.wantClose = false; this.setMarks(null); this.setAxis(null); this.stopCath(); if (this.fan4) { this.group.remove(this.fan4); free(this.fan4); this.fan4 = null; } };

  // ---------------------------------------------------------------- v4.2 the other tests: a scene, organs that only the tests need, skin, probe, needle, way of a scope
  // opt: {sc: scene, ids, clin: opacity overrides, box, dir, skin: 0..1, fan: [ids], needle: id, line: 1, route: id, scope: thickness in mm}
  const CMAT = { skin: ['#dba688', 0.62], thyroid: ['#9a4a3f', 0.42], organ: ['#c98b78', 0.5], lp_skin: ['#dba688', 0.62], lp_bone: ['#ddd0b8', 0.62], lp_disc: ['#c9dbe2', 0.5], lp_sac: ['#c9a96a', 0.4], lp_cord: ['#f0dfb4', 0.45], lp_root: ['#dc9a17', 0.45] };
  P.ensureClin4 = function () {
    if (this.clin4 || !this.mf.clinic) return Promise.resolve(); const S = this.mf.clinic;
    return this.clin4P || (this.clin4P = H.meshBin('clinic', S.file, S.meshes, S.bytes).then(buf => { if (this.disposed) return; const G = this.clin4 = new THREE.Group();
      for (const me of S.meshes) { const g = H.geometryFor(me, buf), q = CMAT[me.id] || CMAT[me.mat] || CMAT.organ, m = new THREE.Mesh(g, new H.Phys({ color: me.id === 'urethra' || me.id === 'ureter' ? '#d9a441' : me.id === 'prostate' ? '#b9705d' : q[0], roughness: q[1], metalness: 0, transparent: true, side: /skin/.test(me.id) ? THREE.FrontSide : THREE.DoubleSide })); m.userData.id = me.id; m.visible = false; G.add(m); }
      this.group.add(G); }).catch(() => { this.clin4P = null; }));
  };
  const show = (m, o) => { m.visible = o > 0; m.material.opacity = o; m.material.transparent = o < 1; m.material.depthWrite = o >= 0.99; m.renderOrder = o < 1 ? (/skin/.test(m.userData.id) ? 6 : 5) : 1; m.material.needsUpdate = true; };
  P.setSkin = function (o) { this.dirty = true; if (this.clin4) for (const m of this.clin4.children) if (/skin/.test(m.userData.id)) show(m, m.userData.id === (this.clinScene && this.clinScene.skin || 'skin') ? o : 0);
    /* under a solid skin the bones that reach beyond its cut edge are hidden */ const I = this.clinScene && this.clinScene.skin && this.bm4 && this.bm4.only && this.bm4.only.ids; if (I && this.apply) { for (const k of Object.keys(I)) I[k] = o >= 0.99 ? 0 : 1; if (this.clin4) for (const m of this.clin4.children) { const c = this.clinScene.clin[m.userData.id]; if (c && !/skin/.test(m.userData.id)) show(m, o >= 0.99 ? 0 : c); } this.apply(); } };
  P.gameScene = k => MAPS[k];   // v4.18: the practice page shows the same surroundings
  P.gameClin = function (c) { return this.ensureClin4().then(() => { if (this.clin4) for (const m of this.clin4.children) show(m, /skin/.test(m.userData.id) ? 0 : c[m.userData.id] || 0); }); };
  P.startMap = function (opt, key) {
    const S = MAPS[opt.sc], had = this.dive4; if (had) { this.endDive(); this.dive4 = null; } const sys = Object.assign({ bones: 2, organs: 2, arteries: 0, veins: 0, nerves: S.sys.nerves ? 2 : 0 }, S.load), same = this.clinScene === S && this.bm4; this.clinScene = S;
    const jobs = [this.setBody({ reg: S.reg, sys, only: { ids: Object.assign({}, S.ids, opt.ids), sys: S.sys } }, true), this.ensureClin4()]; if (S.load && S.load.inside) jobs.push(this.ensureInside());
    return Promise.all(jobs).then(() => { if (this.clinKey !== key || this.disposed) return; const C = Object.assign({}, S.clin, opt.clin); if (this.clin4) for (const m of this.clin4.children) if (!/skin/.test(m.userData.id)) show(m, C[m.userData.id] || 0); this.setSkin(opt.skin || 0);
      const G = this.map4 = new THREE.Group(); this.group.add(G); for (const f of opt.fan || []) { const E = this.clin.fan[f], d = V3(E.d).normalize(), l = V3(E.l).normalize(); this.showFan({ p: V3(E.p), d, l, n: d.clone().cross(l) }, { a: E.a, r: E.r, k: Math.min(1, Math.max(0.42, E.r / 150)), G }); }
      if (opt.line) { const c = new THREE.CatmullRomCurve3(this.clin.lpline.map(q => V3([q[0], q[1] - 2.5, q[2]]))), m = new THREE.Mesh(new THREE.TubeGeometry(c, 80, 1.1, 8), new THREE.MeshBasicMaterial({ color: '#0f766e', toneMapped: false })); G.add(m); }
      for (const k of opt.tubes || []) this.addTube(this.clin.tube[k], G, opt.solid); if (opt.ghost) this.addGhost(this.clin.ghost[opt.ghost], G);
      if (opt.needle) this.addNeedle(this.clin.nd[opt.needle], G); const b = opt.box || S.box, fly = b && new THREE.Box3(new THREE.Vector3(b[0], b[4], -b[3]), new THREE.Vector3(b[1], b[5], -b[2]));
      if (opt.route) { this.scopeR = opt.scope || 0; this.startCath(opt.route, opt.dir || S.dir, fly); } else if (fly && (!same || opt.box || this.mapBox !== b || this.mapDir !== (opt.dir || S.dir))) this.flyBox(fly, opt.dir || S.dir); this.mapBox = b; this.mapDir = opt.dir || S.dir; this.dirty = true; });
  };
  // v4.7 grafts, drains, implants, edges of bone flaps, cuts: {p: points, r: radius, c: colour}; one point is drawn as a ball
  P.addTube = function (t, G) {
    if (!t) return; const p = t.p.map(V3);
    if (t.s) {                                                                                                               // a lens-shaped layer: outer and inner grid
      const [a, b] = t.s, n = a * b, I = [], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap(q => [q.x, q.y, q.z]), 3)); for (let i = 0; i < a - 1; i++) for (let j = 0; j < b - 1; j++) { const q = [i * b + j, i * b + j + 1, (i + 1) * b + j, (i + 1) * b + j + 1]; if (q.some(x => !t.k[x])) continue; I.push(q[0], q[1], q[2], q[1], q[3], q[2], n + q[0], n + q[2], n + q[1], n + q[1], n + q[2], n + q[3]); }
      g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: t.c, roughness: 0.45, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -800 })); m.renderOrder = 4; G.add(m); return;
    }
    if (t.b) {                                                                                                               // a box with round corners (pacemaker)
      const [w, h, d] = t.b, r = t.r, S = new THREE.Shape(); S.moveTo(-w / 2 + r, -h / 2); S.lineTo(w / 2 - r, -h / 2); S.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); S.lineTo(w / 2, h / 2 - r); S.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); S.lineTo(-w / 2 + r, h / 2); S.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); S.lineTo(-w / 2, -h / 2 + r); S.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
      const g = new THREE.ExtrudeGeometry(S, { depth: d - 3, bevelEnabled: true, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 4, curveSegments: 10 }); g.translate(0, 0, -(d - 3) / 2); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: t.c, roughness: 0.3, metalness: 0.65 })); m.position.copy(p[0]); m.renderOrder = 4; G.add(m); return;
    }
    if (t.n) {                                                                                                               // a hole in the bone: dark disc with an edge
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), V3(t.n).normalize()), a = new THREE.Mesh(new THREE.CircleGeometry(t.r, 32), new THREE.MeshBasicMaterial({ color: t.c, side: THREE.DoubleSide })), e = new THREE.Mesh(new THREE.TorusGeometry(t.r, 0.9, 10, 40), new THREE.MeshBasicMaterial({ color: '#d98a00', toneMapped: false })); for (const m of [a, e]) { m.position.copy(p[0]).addScaledVector(V3(t.n).normalize(), 1.2); m.quaternion.copy(q); m.renderOrder = 5; G.add(m); } return;
    }
    const g = p.length === 1 ? new THREE.SphereGeometry(t.r, 28, 20) : new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, false, 'centripetal'), Math.max(12, p.length * 4), t.r, 14), metal = t.c === '#8fa0b3', line = t.r <= 1.25 && !metal;
    const M = line ? new THREE.MeshBasicMaterial({ color: t.c, toneMapped: false }) : new THREE.MeshStandardMaterial({ color: t.c, roughness: metal ? 0.32 : 0.5, metalness: metal ? 0.6 : 0 }), m = new THREE.Mesh(g, M); m.renderOrder = 4; if (p.length === 1) m.position.copy(p[0]); G.add(m);
    if (p.length > 1 && !line) for (const e of [p[0], p[p.length - 1]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(t.r, 16, 12), M); b.position.copy(e); G.add(b); }
  };
  // a copy of an organ at another place (the transplanted kidney)
  P.addGhost = function (q, G) { if (!q) return; const d = V3(q.at).sub(V3(q.c)); for (const m of this.meshes) if (m.userData.id === q.id && m.userData.side === q.side && !m.userData.far) { const c = new THREE.Mesh(m.geometry.clone(), new THREE.MeshStandardMaterial({ color: '#a8483f', roughness: 0.45 })); c.position.copy(d); c.renderOrder = 3; G.add(c); break; } };
  // the needle slides in from outside until its tip is where it has to be
  P.addNeedle = function (N, G) {
    const a = V3(N[0]), b = V3(N[1]), d = b.clone().sub(a), dep = d.length(); d.normalize(); const L = dep + 42, Q = new THREE.Group(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), M = new THREE.MeshStandardMaterial({ color: '#8fa0b3', metalness: 0.55, roughness: 0.3 });
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, L, 12), M), hub = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.4, 13, 16), new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.5 })), t = new THREE.Mesh(new THREE.SphereGeometry(1.7, 14, 10), new THREE.MeshBasicMaterial({ color: '#f59e0b', depthTest: false, transparent: true })), sh = s.clone(); sh.material = new THREE.MeshBasicMaterial({ color: '#334155', transparent: true, opacity: 0.55, depthTest: false });
    s.position.copy(d).multiplyScalar(-L / 2); sh.position.copy(s.position); hub.position.copy(d).multiplyScalar(-L); t.renderOrder = 11; sh.renderOrder = 9; for (const o of [s, hub, sh]) o.quaternion.copy(q); Q.add(s, sh, hub, t); G.add(Q); this.need4 = { Q, a, b, d, dep, t: reduce() ? 9 : 0, last: 0 }; this.tickNeedle(0);
  };
  P.tickNeedle = function (now) { const n = this.need4; if (!n || (n.t > 4 && n.done)) return; const dt = n.last ? Math.min(0.08, (now - n.last) / 1000) : 0; n.last = now; n.t += dt; const x = Math.max(0, Math.min(1, (n.t - 1.1) / 2.4)), e = x * x * (3 - 2 * x); n.Q.position.copy(n.a).addScaledVector(n.d, -34 * (1 - e) + n.dep * e); n.done = x >= 1; this.dirty = true; };

  // ---------------------------------------------------------------- ultrasound: the fan of the probe in its window
  P.fan = function (win) {
    const E = this.clin.echo[win]; if (!E) return null; const p = V3(E.p), d = V3(E.d).normalize(), l = V3(E.l).normalize(), n = d.clone().cross(l).normalize(); return { p, d, l, n };
  };
  P.showFan = function (F, o) {
    const own = o && o.G, k = own ? o.k : 1;
    const g = new THREE.BufferGeometry(), N = 36, A = own ? o.a : 0.72, R = own ? o.r : 168, pos = [F.p.x, F.p.y, F.p.z], uv = [0, 0], ix = [], G = own || (this.fan4 = new THREE.Group());
    for (let i = 0; i <= N; i++) { const t = -A + 2 * A * i / N, q = F.p.clone().addScaledVector(F.d, Math.cos(t) * R).addScaledVector(F.l, Math.sin(t) * R); pos.push(q.x, q.y, q.z); uv.push(i / N, 1); if (i) ix.push(0, i, i + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
    const e = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.LineBasicMaterial({ color: own ? '#0284c7' : '#0ea5e9', transparent: true, opacity: 0.9, depthTest: !own }));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: own ? 0.2 : 0.13, side: THREE.DoubleSide, depthWrite: false, depthTest: !own })); m.renderOrder = e.renderOrder = own ? 7 : 6; G.add(m, e);
    const pr = new THREE.Mesh(new THREE.CapsuleGeometry(9 * k, 34 * k, 8, 20), new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45 })); pr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), F.d); pr.position.copy(F.p).addScaledVector(F.d, -26 * k); G.add(pr);
    if (!own) this.group.add(G); this.dirty = true;
  };

  // ---------------------------------------------------------------- catheter: a wire that advances step by step along the real vessels
  P.startCath = function (route, dir, box) {
    this.stopCath(); this.cathR = this.cathR || { value: 1.4 }; this.cathDir = dir || [-0.16, 0.05, -1]; const R = this.clin.cath[route]; if (!R) return; const pts = [], end = []; for (const s of R) { for (const p of s) { const v = V3(p); if (!pts.length || pts[pts.length - 1].distanceTo(v) > 1.2) pts.push(v); } end.push(pts.length - 1); }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); let L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); const T = L[L.length - 1], n = Math.min(900, Math.round(T / 2.5)), g = new THREE.TubeGeometry(curve, n, 1, 8, false), M = new THREE.MeshBasicMaterial({ color: '#0b1220', depthTest: false, transparent: true, toneMapped: false });
    // thickness: the wire stays visible from far away (set in the shader from the size of a pixel)
    M.onBeforeCompile = sh => { sh.uniforms.uR = this.cathR; sh.vertexShader = 'uniform float uR;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * (uR - 1.0);'); };
    const w = new THREE.Mesh(g, M), halo = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, opacity: 0.85, toneMapped: false, side: THREE.BackSide })); halo.material.onBeforeCompile = sh => { sh.uniforms.uR = this.cathR; sh.vertexShader = 'uniform float uR;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * (uR * 1.75 - 1.0);'); };
    halo.renderOrder = 9; w.renderOrder = 10; const tip = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: '#f59e0b', depthTest: false, transparent: true, toneMapped: false })); tip.renderOrder = 11; const G = new THREE.Group(); 
    // v4.26 the way still ahead: a thin line in the colour of the tip, so that the whole route is seen from the start
    const ahead = new THREE.Mesh(new THREE.TubeGeometry(curve, n, 1, 6, false), new THREE.MeshBasicMaterial({ color: '#d98a00', depthTest: false, transparent: true, opacity: 0.75, toneMapped: false })); ahead.material.onBeforeCompile = sh => { sh.uniforms.uR = this.cathR; sh.vertexShader = 'uniform float uR;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * (uR * 0.6 - 1.0);'); }; ahead.renderOrder = 8;
    G.add(ahead, halo, w, tip); this.group.add(G); if (this.bm4 && this.bm4.only) this.bm4.only = { ids: Object.assign({}, this.bm4.only.ids), sys: this.bm4.only.sys };
    this.cath4 = { G, g, tip, curve, n, T, ends: end.map(i => L[i]), L, pts, s: 0, step: -1, last: 0, hold: 0, route, play: false, until: null, lit: [], full: false }; const b = this.cath4.all = new THREE.Box3().setFromPoints(pts); b.expandByScalar(20); if (box) this.cath4.all = box; this.flyBox(this.cath4.all, this.cathDir, 900); this.placeCath();
  };
  P.stopCath = function () { this.lit4 = null; if (this.cath4) { this.group.remove(this.cath4.G); free(this.cath4.G); this.cath4 = null; this.inject4 = null; this.dirty = true; } };
  // on: the whole way in one go; off: stop where it is
  P.cathPlay = function (on) { const c = this.cath4; if (!c) return; if (on && c.s >= c.T) { c.s = 0; c.step = -1; } c.play = on; c.until = null; c.last = 0; if (on && c.step >= 0) this.cathShow(c.step); this.dirty = true; };
  // v4.26 one step: the wire runs through this vessel and stops at its end
  P.cathGo = function (i) { const c = this.cath4; if (!c) return; const n = c.ends.length; if (i >= n) { c.s = c.T; c.step = i; c.play = false; this.placeCath(); this.cathShow(i); if (this.opts.onCath) this.opts.onCath(i, true); return; }
    const a = i ? c.ends[i - 1] : 0; if (!(c.s >= a && c.s < c.ends[i] - 0.5)) c.s = a; c.step = i; c.until = i; c.last = 0; c.hold = 0.55; c.play = true; if (reduce()) { c.s = c.ends[i]; c.play = false; } this.placeCath(); this.cathShow(i); if (this.opts.onCath) this.opts.onCath(i, !c.play); };
  P.cathAll = function () { const c = this.cath4; if (!c) return; c.near = false; this.cathLight(null); this.flyBox(c.all, this.cathDir, reduce() ? 1 : 900); };
  // the vessel of a step: seen from close by and in full colour, the others stay faint
  P.cathShow = function (i) { const c = this.cath4, q = Math.min(i, c.ends.length - 1); this.cathLight((STEPV[c.route] || [])[i]); const ms = reduce() ? 1 : 900;
    if (HEARTR[c.route] && i >= c.ends.length - 2) { if (!c.near) { c.near = true; this.flyBox(this.boxOf(m => m.userData.id === 'heart').expandByScalar(26), [-0.2, 0.1, -1], 1100); } return; } c.near = false;
    let b; if (i > q) b = this.boxOf(m => /^(ica|mca_m[1-4]|aca_a[12])$/.test(m.userData.id) && m.userData.side === 'R').expandByScalar(16); else { const a = q ? c.ends[q - 1] : 0; b = new THREE.Box3(); c.pts.forEach((p, k) => { if (c.L[k] >= a - 1 && c.L[k] <= c.ends[q] + 1) b.expandByPoint(p); }); b.expandByScalar(18); const z = b.getSize(new THREE.Vector3()), m = Math.max(c.T < 260 ? 60 : 75, Math.min(120, (c.ends[q] - a) * 1.7)); b.expandByVector(new THREE.Vector3(...z.toArray().map(x => Math.max(0, m - x) / 2))); }
    this.flyBox(b, i > q ? [-1, 0.12, -0.75] : this.cathDir, ms); };
  P.cathLight = function (L) { const c = this.cath4, o = this.bm4 && this.bm4.only; if (!c || !o) return; for (const k of c.lit) { if (c.was[k] === undefined) delete o.ids[k]; else o.ids[k] = c.was[k]; } c.lit = []; c.was = {}; for (const k of L || []) { c.was[k] = o.ids[k]; o.ids[k] = 1; c.lit.push(k); } this.lit4 = c.lit.length ? c.lit : null; this.apply(); this.dirty = true; };
  P.placeCath = function () { const c = this.cath4, i = Math.max(1, c.L.findIndex(q => q >= c.s) < 0 ? c.L.length - 1 : c.L.findIndex(q => q >= c.s)), f = (c.s - c.L[i - 1]) / Math.max(0.01, c.L[i] - c.L[i - 1]), p = c.pts[i - 1].clone().lerp(c.pts[i], Math.max(0, Math.min(1, f)));
    c.g.setDrawRange(0, Math.max(1, Math.round(c.s / c.T * c.n)) * 48); c.tip.position.copy(p); this.dirty = true; };
  P.tickCath = function (now) {
    const c = this.cath4; const px = 2 * this.camera.position.distanceTo(c.tip.position) * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) / Math.max(1, this.el.clientHeight); if (this.cathR) this.cathR.value = Math.max(this.scopeR || 0.9, 1.35 * px); c.tip.scale.setScalar(Math.max(2.4, (this.scopeR || 0) * 1.5, 4 * px));
    if (c.play && c.s < c.T) { const dt = c.last ? Math.min(0.08, (now - c.last) / 1000) : 0; c.last = now; if (c.hold > 0) c.hold -= dt; else { const k = Math.max(0, c.step), lim = c.ends[Math.min(c.ends.length - 1, c.step < 0 ? 0 : c.step)], len = lim - (k ? c.ends[k - 1] : 0); if (c.step < 0) { c.step = 0; c.hold = 0.9; this.cathShow(0); if (this.opts.onCath) this.opts.onCath(0, false); }
          c.s = Math.min(lim, c.s + dt * Math.max(22, len / 2.8)); if (c.s >= lim && c.until === c.step) { c.play = false; if (this.opts.onCath) this.opts.onCath(c.step, true); } else if (c.s >= lim && c.step < c.ends.length - 1) { c.step++; c.hold = 1.3; this.cathShow(c.step); if (this.opts.onCath) this.opts.onCath(c.step, false); } else if (c.s >= c.T - 0.01) { c.s = c.T; c.play = false; if ((STEPV[c.route] || []).length > c.ends.length) this.cathGo(c.ends.length); else if (this.opts.onCath) this.opts.onCath(c.ends.length - 1, true); } }
      this.placeCath(); }
    this.dirty = this.dirty || c.play;
  };
}
