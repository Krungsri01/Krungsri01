// ສ້າງໄຟລ໌ supabase/seed_prices.sql ຈາກຂໍ້ມູນລາຄາທອງຍ້ອນຫຼັງ (ຟຣີ)
// ແລ່ນ: node scripts/build-seed.mjs
//
// ແຫຼ່ງຂໍ້ມູນ:
//   - freegoldapi.com : ລາຍວັນ (ໃຊ້ຕັ້ງແຕ່ START_DATE)
//   - datahub.io core/gold-prices : ລາຍເດືອນ (ໃຊ້ຕື່ມຊ່ວງທີ່ລາຍວັນບໍ່ມີ)

import { writeFileSync } from 'node:fs'

const START_DATE = '2021-01-01'
const OUT = new URL('../supabase/seed_prices.sql', import.meta.url)

async function getDaily() {
  const res = await fetch('https://freegoldapi.com/data/latest.json')
  const rows = await res.json()
  return rows
    .filter((r) => r.date >= START_DATE)
    .map((r) => ({ date: r.date, price: r.price }))
}

async function getMonthly() {
  const res = await fetch('https://datahub.io/core/gold-prices/r/monthly.csv')
  const text = await res.text()
  return text
    .trim()
    .split('\n')
    .slice(1) // ຂ້າມແຖວຫົວຕາຕະລາງ
    .map((line) => {
      const [month, price] = line.split(',')
      return { date: `${month}-01`, price: Number(price) }
    })
}

const daily = await getDaily()
const lastDaily = daily.at(-1).date
const monthly = (await getMonthly()).filter((r) => r.date > lastDaily)
// ໃຊ້ Map ເພື່ອຕັດວັນທີທີ່ຊ້ຳກັນອອກ (ຖ້າຊ້ຳ ເອົາແຖວສຸດທ້າຍ)
const byDate = new Map()
for (const r of [...daily, ...monthly]) {
  if (r.price > 0) byDate.set(r.date, r)
}
const all = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))

const values = all
  .map((r) => `('${r.date} 00:00:00+00', ${r.price.toFixed(2)})`)
  .join(',\n')

const sql = `-- ລາຄາທອງຍ້ອນຫຼັງ ${all[0].date} ຫາ ${all.at(-1).date} (${all.length} ແຖວ)
-- ສ້າງໂດຍ scripts/build-seed.mjs. ແລ່ນໃນ Supabase SQL Editor ຫຼັງຈາກ schema.sql
insert into public.gold_prices (ts, price_usd) values
${values}
on conflict (ts) do nothing;
`

writeFileSync(OUT, sql)
console.log(`ຂຽນ ${all.length} ແຖວ (${all[0].date} → ${all.at(-1).date}) ລົງ supabase/seed_prices.sql`)
