import { g, m } from './catalog-helpers.mjs';

export const core4 = [
  { name: 'Haval', slug: 'haval', country: 'Китай', tier: 1, models: [
    m('H6', 'h6', 'suv', [g('I поколение', 2011, 2017, 'кроссовер'), g('II поколение', 2017, 2020, 'кроссовер'), g('III поколение', 2020, null, 'кроссовер')], { popular: true }),
    m('Jolion', 'jolion', 'suv', [g('I поколение', 2020, 2023, 'кроссовер'), g('Рестайлинг', 2023, null, 'кроссовер')], { popular: true }),
    m('Dargo', 'dargo', 'suv', [g('I поколение', 2021, null, 'кроссовер')]),
    m('F7', 'f7', 'suv', [g('I поколение', 2018, 2021, 'кроссовер'), g('Рестайлинг', 2021, null, 'кроссовер')]),
    m('F7x', 'f7x', 'suv', [g('I поколение', 2019, 2021, 'кроссовер'), g('Рестайлинг', 2021, null, 'кроссовер')]),
    m('H9', 'h9', 'suv', [g('I поколение', 2014, 2021, 'внедорожник'), g('II поколение', 2021, null, 'внедорожник')]),
    m('M6', 'm6', 'suv', [g('I поколение', 2017, 2020, 'кроссовер'), g('II поколение', 2020, null, 'кроссовер')]),
  ]},
  { name: 'Chery', slug: 'chery', country: 'Китай', tier: 1, models: [
    m('Tiggo 7 Pro', 'tiggo-7-pro', 'suv', [g('Tiggo 7', 2016, 2019, 'кроссовер'), g('Tiggo 7 Pro', 2019, null, 'кроссовер')], { popular: true }),
    m('Tiggo 8 Pro', 'tiggo-8-pro', 'suv', [g('Tiggo 8', 2018, 2020, 'кроссовер'), g('Tiggo 8 Pro', 2020, null, 'кроссовер')], { popular: true }),
    m('Tiggo 4 Pro', 'tiggo-4-pro', 'suv', [g('Tiggo 4', 2017, 2020, 'кроссовер'), g('Tiggo 4 Pro', 2020, null, 'кроссовер')]),
    m('Tiggo 9', 'tiggo-9', 'suv', [g('I поколение', 2023, null, 'кроссовер')]),
    m('Arrizo 8', 'arrizo-8', 'de', [g('I поколение', 2022, null, 'седан')]),
    m('Arrizo 5', 'arrizo-5', 'c', [g('I поколение', 2016, 2021, 'седан'), g('II поколение', 2021, null, 'седан')]),
  ]},
  { name: 'Geely', slug: 'geely', country: 'Китай', tier: 1, models: [
    m('Coolray', 'coolray', 'suv', [g('I поколение', 2018, 2022, 'кроссовер'), g('Рестайлинг', 2022, null, 'кроссовер')], { popular: true }),
    m('Atlas', 'atlas', 'suv', [g('I поколение', 2016, 2019, 'кроссовер'), g('Atlas Pro', 2019, 2022, 'кроссовер'), g('Atlas 2022', 2022, null, 'кроссовер')]),
    m('Monjaro', 'monjaro', 'suv', [g('I поколение', 2021, null, 'кроссовер')]),
    m('Tugella', 'tugella', 'suv', [g('I поколение', 2019, null, 'кроссовер')]),
    m('Okavango', 'okavango', 'suv', [g('I поколение', 2020, null, 'кроссовер')]),
    m('Emgrand', 'emgrand', 'c', [g('I поколение', 2009, 2016, 'седан'), g('II поколение', 2016, 2021, 'седан'), g('III поколение', 2021, null, 'седан')]),
    m('Preface', 'preface', 'de', [g('I поколение', 2020, null, 'седан')]),
  ]},
  { name: 'Exeed', slug: 'exeed', country: 'Китай', tier: 1, models: [
    m('TXL', 'txl', 'premium', [g('I поколение', 2019, 2022, 'кроссовер'), g('II поколение', 2022, null, 'кроссовер')], { popular: true }),
    m('VX', 'vx', 'premium', [g('I поколение', 2020, null, 'кроссовер')]),
    m('LX', 'lx', 'premium', [g('I поколение', 2021, null, 'кроссовер')]),
    m('RX', 'rx', 'premium', [g('I поколение', 2023, null, 'кроссовер')]),
  ]},
];
