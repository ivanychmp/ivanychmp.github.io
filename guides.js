(() => {
  'use strict';
  const form = document.querySelector('form[data-tool]');
  const fields = [...form.querySelectorAll('input')];
  const get = id => document.getElementById(id);
  const panel = form.querySelector('.results');
  const bar = form.querySelector('.bar');
  const money = n => new Intl.NumberFormat('ru-RU', {maximumFractionDigits:2}).format(n/100) + ' ₽';
  const number = n => n.toLocaleString('ru-RU', {maximumFractionDigits:2});
  const pct = n => (n > 0 && n < 0.01 ? '< 0,01' : number(n)) + '%';
  const cents = n => n > 0 && n < 1 ? '< 0,01 ₽' : money(n);
  const abs = n => Math.abs(n);

  // Store currency in whole kopecks. A blank optional field differs from a zero.
  function read(id, whole = false, signed = false) {
    const input = get(id);
    const raw = input.value.trim().replace(/\s/g,'').replace(',','.');
    if (!raw && !input.required) return null;
    const label = input.labels[0].firstElementChild.textContent;
    if (!(whole ? /^\d+$/ : signed ? /^-?\d+(?:\.\d{0,2})?$/ : /^\d+(?:\.\d{0,2})?$/).test(raw)) {
      fail(id, 'Проверьте поле «' + label + '». ' + (whole ? 'Введите целое число от нуля.' :
        (signed ? 'Введите сумму с точностью до копеек.' : 'Введите сумму от нуля с точностью до копеек.')));
    }
    const value = Number(raw);
    if (abs(value) > (whole ? 10000000 : 99999999999)) fail(id, 'Слишком большое значение в поле «' + label + '».');
    return whole ? value : Math.round(value * 100);
  }
  function fail(id, message) {
    get(id).setAttribute('aria-invalid','true');
    throw new RangeError(message);
  }
  function show(value, detail, note, fill = null, error = false) {
    get('result').textContent = value;
    get('detail').textContent = detail;
    get('note').textContent = note;
    bar.hidden = fill === null;
    get('fill').style.width = Math.min(100, fill || 0) + '%';
    get('fill').classList.toggle('exceeded', fill > 100);
    panel.classList.toggle('invalid',error);
  }
  function drr() {
    const spend = read('spend'), sales = read('sales'), orders = read('orders');
    if (!sales) fail('sales','При нулевой выручке ДРР не определена. Укажите сумму выкупов после возвратов.');
    if (orders !== null && orders < sales) fail('orders','Сумма заказов меньше выручки по выкупам. Сверьте период и скидки или оставьте сумму заказов пустой.');
    const share = spend / sales * 100;
    let detail = 'Заполните сумму заказов, чтобы сравнить две доли.';
    if (orders !== null) {
      const byOrders = spend / orders * 100;
      const diff = share - byOrders;
      detail = 'ДРР по заказам — ' + pct(byOrders) + '. Разница — ' +
        (diff > 0 && diff < 0.01 ? '< 0,01' : number(diff)) + ' п. п.';
    }
    const note = share > 100 ? 'Расходы на рекламу превышают выручку на ' + money(spend - sales) + '.' :
      'Из каждых 100 ₽ выручки на рекламу ушло ' + cents(share * 100) + '.';
    show(pct(share),detail,note,share);
  }
  function cpc() {
    const clicks = read('clicks',true), sold = read('buyouts',true);
    if (!clicks) fail('clicks','Для расчёта цены клика нужен хотя бы один клик.');
    if (!sold) fail('buyouts','Без выкупов эта выборка не даёт оснований рассчитывать ставку. Проверьте завершённые заказы.');
    const margin = read('margin',false,true), target = read('target'), spend = read('spend');
    const budget = (margin - target) * sold;
    if (!Number.isSafeInteger(budget)) fail('buyouts','Слишком большая сумма для точного расчёта. Разделите данные на периоды.');
    if (budget < 0) {
      show('—','Цель недостижима даже без рекламы.', 'До цели не хватает ' + money(-budget) + ' за все выкупы до рекламных расходов.',null,true);
      return;
    }
    // A cap must not be rounded up beyond the affordable price.
    const cap = Math.floor(budget / clicks);
    const limit = budget > 0 && cap === 0 ? '< 0,01 ₽' : money(cap);
    let detail = 'Добавьте расходы, чтобы сравнить предел с фактической ценой клика.';
    let note = 'Лимит на рекламу — ' + money(budget) + '.';
    let fill = null;
    if (spend !== null) {
      const diff = spend - budget;
      detail = 'Фактический CPC — ' + cents(spend / clicks) + '. ' +
        (diff === 0 ? 'Ровно на пределе.' : (diff > 0 ? 'Выше' : 'Ниже') + ' предела на ' + cents(abs(diff) / clicks) + '.');
      note += diff === 0 ? ' Бюджет использован полностью.' :
        (diff > 0 ? ' Расходы выше на ' : ' Запас — ') + money(abs(diff)) + '.';
      fill = budget ? spend / budget * 100 : null;
    }
    show(limit, detail, note, fill);
  }
  function calculate() {
    fields.forEach(input => input.removeAttribute('aria-invalid'));
    try {
      if (form.dataset.tool === 'cpc') cpc();
      else drr();
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      show('—',error.message,'',null,true);
    }
  }
  form.addEventListener('input',calculate);
  form.addEventListener('reset',event => {
    event.preventDefault();
    for (const input of fields) input.value = input.defaultValue;
    calculate();
  });
  form.addEventListener('submit',event => {event.preventDefault(); calculate();});
  calculate();
})();
