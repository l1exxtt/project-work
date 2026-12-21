import { g, m } from './catalog-helpers.mjs';

export const more6 = [
  { name: 'Voyah', slug: 'voyah', country: 'Китай', tier: 2, models: [
    m('Free', 'free', 'premium', [g('I поколение', 2021, null, 'кроссовер')]),
    m('Dream', 'dream', 'premium', [g('I поколение', 2022, null, 'минивэн')]),
    m('Passion', 'passion', 'premium', [g('I поколение', 2023, null, 'седан')]),
    m('Courage', 'courage', 'premium', [g('I поколение', 2024, null, 'кроссовер')]),
  ]},
  { name: 'Hongqi', slug: 'hongqi', country: 'Китай', tier: 2, models: [
    m('H5', 'h5', 'premium', [g('I поколение', 2017, 2022, 'седан'), g('II поколение', 2022, null, 'седан')]),
    m('H9', 'h9', 'premium', [g('I поколение', 2020, null, 'седан')]),
    m('HS5', 'hs5', 'premium', [g('I поколение', 2019, null, 'кроссовер')]),
    m('HS7', 'hs7', 'premium', [g('I поколение', 2019, null, 'кроссовер')]),
    m('E-HS9', 'e-hs9', 'premium', [g('I поколение', 2020, null, 'кроссовер')]),
  ]},
  { name: 'Seres / AITO', slug: 'seres', country: 'Китай', tier: 2, models: [
    m('Seres 5', 'seres-5', 'premium', [g('I поколение', 2022, null, 'кроссовер')]),
    m('Seres 7', 'seres-7', 'premium', [g('I поколение', 2022, null, 'кроссовер')]),
    m('AITO M5', 'aito-m5', 'premium', [g('I поколение', 2021, null, 'кроссовер')]),
    m('AITO M7', 'aito-m7', 'premium', [g('I поколение', 2022, null, 'кроссовер')]),
    m('AITO M9', 'aito-m9', 'premium', [g('I поколение', 2023, null, 'кроссовер')]),
  ]},
  { name: 'Deepal', slug: 'deepal', country: 'Китай', tier: 2, models: [
    m('SL03', 'sl03', 'de', [g('I поколение', 2022, null, 'лифтбек')]),
    m('S07', 's07', 'premium', [g('I поколение', 2023, null, 'кроссовер')]),
    m('S05', 's05', 'suv', [g('I поколение', 2024, null, 'кроссовер')]),
  ]},
  { name: 'MG', slug: 'mg', country: 'Китай', tier: 2, models: [
    m('HS', 'hs', 'suv', [g('I поколение', 2018, 2023, 'кроссовер'), g('II поколение', 2024, null, 'кроссовер')]),
    m('ZS', 'zs', 'suv', [g('I поколение', 2017, null, 'кроссовер')]),
    m('MG5', 'mg5', 'c', [g('I поколение', 2018, null, 'седан')]),
    m('MG6', 'mg6', 'c', [g('II поколение', 2017, 2020, 'лифтбек'), g('III поколение', 2020, null, 'лифтбек')]),
    m('Cyberster', 'cyberster', 'premium', [g('I поколение', 2024, null, 'кабриолет')]),
  ]},
];
