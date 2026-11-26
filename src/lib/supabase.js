// ເຊື່ອມຕໍ່ກັບ Supabase
// ຄ່າ URL ແລະ anon key ມາຈາກໄຟລ໌ .env.local (ເບິ່ງ .env.example)
// anon key ເປີດເຜີຍໄດ້ ເພາະຄວາມປອດໄພມາຈາກ Row Level Security ໃນຖານຂໍ້ມູນ
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && anonKey)

export const supabase = isSupabaseConfigured ? createClient(url, anonKey) : null
