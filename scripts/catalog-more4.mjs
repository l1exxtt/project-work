import { g, m } from './catalog-helpers.mjs';

export const more4 = [
  { name: 'GAZ', slug: 'gaz', country: 'Россия', tier: 2, models: [
    m('Волга', 'volga', 'c', [g('ГАЗ-31105', 2004, 2010, 'седан'), g('Волга Сайбер', 2008, 2010, 'седан')]),
    m('ГАЗель Бизнес', 'gazelle-business', 'suv', [g('I поколение', 2010, null, 'фургон')]),
    m('ГАЗель NN', 'gazelle-nn', 'suv', [g('I поколение', 2021, null, 'фургон')]),
    m('Соболь NN', 'sobol-nn', 'suv', [g('I поколение', 2021, null, 'фургон')]),
  ]},
  { name: 'UAZ', slug: 'uaz', country: 'Россия', tier: 2, models: [
    m('Hunter', 'hunter', 'suv', [g('I поколение', 2003, 2019, 'внедорожник')]),
    m('Patriot', 'patriot', 'suv', [g('I поколение', 2005, 2014, 'внедорожник'), g('Рестайлинг', 2014, 2020, 'внедорожник'), g('Обновлённый', 2020, null, 'внедорожник')]),
    m('Pickup', 'pickup', 'suv', [g('I поколение', 2008, 2014, 'пикап'), g('Рестайлинг', 2014, null, 'пикап')]),
    m('Profi', 'profi', 'suv', [g('I поколение', 2017, null, 'фургон')]),
  ]},
  { name: 'Moskvich', slug: 'moskvich', country: 'Россия', tier: 2, models: [
    m('3', 'moskvich-3', 'suv', [g('I поколение', 2022, null, 'кроссовер')]),
    m('3e', 'moskvich-3e', 'suv', [g('I поколение', 2022, null, 'кроссовер')]),
    m('6', 'moskvich-6', 'c', [g('I поколение', 2023, null, 'лифтбек')]),
    m('8', 'moskvich-8', 'suv', [g('I поколение', 2024, null, 'кроссовер')]),
  ]},
  { name: 'Belgee', slug: 'belgee', country: 'Беларусь', tier: 2, models: [
    m('X50', 'x50', 'suv', [g('I поколение', 2023, null, 'кроссовер')]),
    m('X70', 'x70', 'suv', [g('I поколение', 2023, null, 'кроссовер')]),
  ]},
  { name: 'Omoda', slug: 'omoda', country: 'Китай', tier: 2, models: [
    m('C5', 'c5', 'suv', [g('I поколение', 2021, null, 'кроссовер')]),
    m('C7', 'c7', 'suv', [g('I поколение', 2023, null, 'кроссовер')]),
    m('S5', 's5', 'c', [g('I поколение', 2023, null, 'седан')]),
  ]},
];
