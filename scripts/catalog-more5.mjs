import { g, m } from './catalog-helpers.mjs';

export const more5 = [
  { name: 'Jaecoo', slug: 'jaecoo', country: 'Китай', tier: 2, models: [
    m('J6', 'j6', 'suv', [g('I поколение', 2024, null, 'кроссовер')]),
    m('J7', 'j7', 'suv', [g('I поколение', 2023, null, 'кроссовер')]),
    m('J8', 'j8', 'suv', [g('I поколение', 2023, null, 'кроссовер')]),
  ]},
  { name: 'Jetour', slug: 'jetour', country: 'Китай', tier: 2, models: [
    m('X70', 'x70', 'suv', [g('I поколение', 2018, 2021, 'кроссовер'), g('X70 Plus', 2021, null, 'кроссовер')]),
    m('X90', 'x90', 'suv', [g('I поколение', 2019, null, 'кроссовер')]),
    m('Dashing', 'dashing', 'suv', [g('I поколение', 2022, null, 'кроссовер')]),
    m('T2', 't2', 'suv', [g('I поколение', 2023, null, 'внедорожник')]),
  ]},
  { name: 'Tank', slug: 'tank', country: 'Китай', tier: 2, models: [
    m('300', '300', 'suv', [g('I поколение', 2021, null, 'внедорожник')]),
    m('400', '400', 'suv', [g('I поколение', 2023, null, 'внедорожник')]),
    m('500', '500', 'premium', [g('I поколение', 2022, null, 'внедорожник')]),
    m('700', '700', 'premium', [g('I поколение', 2024, null, 'внедорожник')]),
  ]},
  { name: 'BYD', slug: 'byd', country: 'Китай', tier: 2, models: [
    m('Song Pro', 'song-pro', 'suv', [g('I поколение', 2019, null, 'кроссовер')]),
    m('Song Plus', 'song-plus', 'suv', [g('I поколение', 2020, null, 'кроссовер')]),
    m('Tang', 'tang', 'premium', [g('I поколение', 2018, 2021, 'кроссовер'), g('II поколение', 2021, null, 'кроссовер')]),
    m('Han', 'han', 'de', [g('I поколение', 2020, null, 'седан')]),
    m('Seal', 'seal', 'de', [g('I поколение', 2022, null, 'седан')]),
    m('Dolphin', 'dolphin', 'ab', [g('I поколение', 2021, null, 'хэтчбек')]),
  ]},
  { name: 'Zeekr', slug: 'zeekr', country: 'Китай', tier: 2, models: [
    m('001', '001', 'premium', [g('I поколение', 2021, 2024, 'лифтбек'), g('Рестайлинг', 2024, null, 'лифтбек')]),
    m('009', '009', 'premium', [g('I поколение', 2022, null, 'минивэн')]),
    m('X', 'x', 'premium', [g('I поколение', 2023, null, 'кроссовер')]),
    m('007', '007', 'premium', [g('I поколение', 2024, null, 'седан')]),
    m('7X', '7x', 'premium', [g('I поколение', 2024, null, 'кроссовер')]),
  ]},
];
