// useBusinessInfo — fetches fiscal/business info from settings (customer_info key).
import type { CustomerInfo } from '~/server/utils/db.ts'

export function useBusinessInfo() {
  const settings = ref<CustomerInfo | null>(null)
  const loading = ref(false)

  async function fetchSettings() {
    loading.value = true
    try {
      settings.value = await $fetch<CustomerInfo>('/api/settings/business-info')
    } catch {
      // Fallback defaults
      settings.value = {
        name: 'FULALA',
        companyName: 'EURO-CONSUL, s.r.o.',
        address: 'Kostečná 121/3, Staré Město, Praha 1',
        phone: '+420 123 456 789',
        email: 'hello@fulala.cz',
        hours: 'Mon–Sun 11:00–22:00',
        ico: '28167007',
        dic: '',
        vatRegistered: false,
        bankAccount: '',
        footerNote: 'Děkujeme za návštevu! / Thank you for visiting!',
        exchangeRate: 24.2,
      }
    } finally {
      loading.value = false
    }
  }

  return { settings, loading, fetchSettings }
}
