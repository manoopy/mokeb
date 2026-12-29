<template>
  <div class="space-y-6 max-w-4xl mx-auto">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold">راهنمای جامع سامانه حسابداری و انبارداری موکب</h1>
        <p class="text-sm text-slate-500 mt-1">مستندات کامل کاربری، شرح بخش‌ها، سناریوهای عملی و قوانین دسترسی</p>
      </div>
      <div class="flex gap-2 no-print">
        <UButton icon="i-lucide-printer" color="neutral" variant="outline" label="چاپ راهنما" @click="printGuide" />
        <UButton to="/" icon="i-lucide-arrow-right" color="primary" variant="soft" label="بازگشت به داشبورد" />
      </div>
    </div>

    <!-- Quick Jump Navigation -->
    <UCard class="no-print">
      <div class="text-xs font-semibold text-slate-500 mb-2">دسترسی سریع به بخش‌ها:</div>
      <div class="flex flex-wrap gap-2">
        <UButton to="#overview" size="xs" color="neutral" variant="soft" icon="i-lucide-sparkles" label="معرفی کلی" />
        <UButton
          v-for="sec in sections"
          :key="sec.id"
          :to="`#${sec.id}`"
          size="xs"
          color="neutral"
          variant="soft"
          :icon="sec.icon"
          :label="sec.shortTitle"
        />
        <UButton to="#scenarios" size="xs" color="primary" variant="soft" icon="i-lucide-list-checks" label="سناریوهای واقعی" />
        <UButton to="#roles" size="xs" color="neutral" variant="soft" icon="i-lucide-users" label="جدول دسترسی کاربران" />
        <UButton to="#tips" size="xs" color="warning" variant="soft" icon="i-lucide-shield-alert" label="نکات امنیتی و نگهداری" />
      </div>
    </UCard>

    <!-- Overview Card -->
    <UCard id="overview" class="scroll-mt-20">
      <template #header>
        <div class="flex items-center gap-2.5">
          <UIcon name="i-lucide-sparkles" class="w-5 h-5 text-primary-600 dark:text-primary-400 shrink-0" />
          <h2 class="font-bold text-base">معرفی کلی و ویژگی‌های کلیدی سامانه</h2>
        </div>
      </template>
      <div class="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <p>
          این سامانه یک وب‌اپلیکیشن اختصاصی، سریع و آنلاین (قابل نصب روی موبایل و کامپیوتر) برای مدیریت کامل حساب‌های مالی سه‌ارزی، متبرعین، اقساط، قرض‌های بین موکب‌ها، فاکتورهای نسیه و انبار کالاهای موکب است.
        </p>
        <ul class="space-y-2 list-disc pr-5">
          <li><strong>تفکیک کامل مراسم‌ها و سال‌های مالی:</strong> هر مراسم (اربعین ۱۴۰۴، عید غدیر، وفات ام‌البنین و...) دارای حساب مالی و انبار مستقل است.</li>
          <li><strong>حسابداری سه‌ارزی بدون خطا (دلار، دینار، تومان):</strong> صندوق هر ارز به‌صورت مجزا نگهداری می‌شود و هیچ تبدیل خودکاری بدون ثبت صرافی انجام نمی‌شود.</li>
          <li><strong>دقت زمانی و مالی:</strong> تمام رکوردها با تاریخ شمسی، روز هفته و ساعت دقیق خودکار ثبت می‌شوند و فیلدهای مبلغ سه‌رقم‌سه‌رقم جدا شده و معادل حروفی (میلیون/میلیارد) را نشان می‌دهند.</li>
          <li><strong>قفل کردن دوره‌های گذشته و انتقال انبار:</strong> پس از اتمام مراسم، مدیر دوره را قفل می‌کند تا تغییر نکند و مانده کالاهای انبار با یک کلیک به سال جدید منتقل می‌شود.</li>
          <li><strong>دو سطح دسترسی:</strong> مدیر کل (دسترسی کامل) و کاربر محدود (فقط ثبت روزانه در مراسم‌های باز).</li>
        </ul>
      </div>
    </UCard>

    <!-- Core Modules -->
    <div class="grid grid-cols-1 gap-4">
      <UCard v-for="sec in sections" :id="sec.id" :key="sec.id" class="scroll-mt-20">
        <template #header>
          <div class="flex items-center gap-2.5">
            <UIcon :name="sec.icon" class="w-5 h-5 text-primary-600 dark:text-primary-400 shrink-0" />
            <h2 class="font-bold text-base">{{ sec.title }}</h2>
          </div>
        </template>
        <div class="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <p v-if="sec.intro">{{ sec.intro }}</p>
          <ul v-if="sec.bullets?.length" class="space-y-2 list-disc pr-5">
            <li v-for="(b, bIdx) in sec.bullets" :key="bIdx">
              <strong class="text-slate-900 dark:text-white">{{ b.label }}:</strong>
              <span>{{ b.detail }}</span>
            </li>
          </ul>
        </div>
      </UCard>
    </div>

    <!-- Real-World Mokeb Scenarios -->
    <UCard id="scenarios" class="scroll-mt-20">
      <template #header>
        <div class="flex items-center gap-2.5">
          <UIcon name="i-lucide-list-checks" class="w-5 h-5 text-primary-600 dark:text-primary-400" />
          <h2 class="font-bold text-base">۷. سناریوهای واقعی و روش ثبت گام‌به‌گام</h2>
        </div>
      </template>
      <div class="space-y-4">
        <div
          v-for="(sc, idx) in scenarios"
          :key="idx"
          class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-1.5"
        >
          <div class="font-bold text-sm text-primary-700 dark:text-primary-300">{{ sc.title }}</div>
          <p class="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{{ sc.steps }}</p>
        </div>
      </div>
    </UCard>

    <!-- Roles Matrix -->
    <UCard id="roles" class="scroll-mt-20">
      <template #header>
        <div class="flex items-center gap-2.5">
          <UIcon name="i-lucide-users" class="w-5 h-5 text-primary-600 dark:text-primary-400" />
          <h2 class="font-bold text-base">۸. مقایسه سطوح دسترسی (مدیر کل و کاربر محدود)</h2>
        </div>
      </template>
      <div class="overflow-x-auto">
        <table class="w-full text-xs sm:text-sm text-right">
          <thead class="border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th class="py-2 px-2">قابلیت</th>
              <th class="py-2 px-2 text-center">مدیر کل (Admin)</th>
              <th class="py-2 px-2 text-center">کاربر محدود (Operator)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="r in roleRows" :key="r.feature">
              <td class="py-2 px-2 font-medium">{{ r.feature }}</td>
              <td class="py-2 px-2 text-center text-emerald-600 font-bold">{{ r.admin }}</td>
              <td class="py-2 px-2 text-center" :class="r.operator === 'خیر' ? 'text-rose-500' : 'text-emerald-600 font-bold'">
                {{ r.operator }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </UCard>

    <!-- Security & Maintenance Tips -->
    <UCard id="tips" class="scroll-mt-20 border-r-4 border-r-amber-500">
      <template #header>
        <div class="flex items-center gap-2.5">
          <UIcon name="i-lucide-shield-alert" class="w-5 h-5 text-amber-600 dark:text-amber-400" />
          <h2 class="font-bold text-base">۹. نکات مهم امنیتی و نگهداری سامانه</h2>
        </div>
      </template>
      <ul class="space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300 list-disc pr-5">
        <li>
          <strong>تغییر رمز عبور پیش‌فرض:</strong> بلافاصله پس از اولین ورود، از بخش <em>تنظیمات ← کاربران سیستم</em> رمز عبور مدیر و کاربر محدود را تغییر دهید.
        </li>
        <li>
          <strong>پشتیبان‌گیری منظم:</strong> در پایان هر هفته و در پایان هر مراسم، یک نسخه فایل پشتیبان (<code>.json</code>) از بخش تنظیمات دانلود و نگهداری کنید.
        </li>
        <li>
          <strong>نصب روی گوشی موبایل (PWA):</strong> برای استفاده راحت‌تر، سایت را در مرورگر گوشی باز کرده و گزینه <em>Add to Home Screen</em> را بزنید تا آیکون سامانه روی صفحه اصلی گوشی نصب شود.
        </li>
      </ul>
    </UCard>
  </div>
</template>

<script setup lang="ts">
function printGuide() {
  if (typeof window !== 'undefined') window.print()
}

const sections = [
  {
    id: 'events',
    shortTitle: 'مراسم‌ها و سال‌ها',
    icon: 'i-lucide-calendar-check',
    title: '۱. مراسم‌ها و تفکیک سال‌های مالی (اربعین، عید غدیر، وفات...)',
    intro: 'تمامی حساب‌های مالی (تراکنش‌ها، موجودی ارزها، خریدهای روزانه و مصرف انبار) به صورت کاملاً مجزا برای «مراسم فعال» ثبت می‌شوند.',
    bullets: [
      {
        label: 'تغییر یا ویرایش مراسم',
        detail: 'از منوی کشویی بالای صفحه می‌توانید بین مراسم‌ها جابه‌جا شوید. در صفحه «مراسم‌ها و سال‌های مالی» می‌توانید مراسم جدید بسازید یا نام و سال مراسم‌های قبلی را ویرایش کنید.'
      },
      {
        label: 'قفل کردن مراسم‌های گذشته',
        detail: 'پس از اتمام مراسم (مثلاً اربعین ۱۴۰۴)، مدیر می‌تواند آن را «قفل» کند تا هیچ‌کس نتواند حساب‌های قدیمی را تغییر دهد.'
      },
      {
        label: 'انتقال مانده انبار به سال جدید',
        detail: 'هنگام ساخت مراسم جدید (مثلاً اربعین ۱۴۰۵)، گزینه «انتقال مانده کالاهای انبار» اقلام باقی‌مانده سال قبل (برنج، شکر و...) را به‌عنوان موجودی اولیه سال جدید منتقل می‌کند.'
      }
    ]
  },
  {
    id: 'currencies',
    shortTitle: 'حساب‌های ارزی و صرافی',
    icon: 'i-lucide-wallet',
    title: '۲. حساب‌های سه‌ارزی (دلار، دینار، تومان) و تبدیل ارز',
    intro: 'صندوق هر سه ارز کاملاً مستقل از هم نگهداری می‌شود تا خطای جمع و تفریق پیش نیاید.',
    bullets: [
      {
        label: 'ورودی و خروجی با ساعت دقیق',
        detail: 'هر دریافت یا پرداخت با تاریخ شمسی، روز هفته و ساعت دقیق ثبت می‌شود و از دکمه‌های «امروز»، «۷ روز اخیر» و «۳۰ روز اخیر» یا بازه تاریخ دلخواه می‌توانید گزارش و خروجی اکسل بگیرید.'
      },
      {
        label: 'تبدیل ارز (صرافی)',
        detail: 'با دکمه «تبدیل ارز (صرافی)» می‌توانید تبدیل پول (مثلاً ۱۰۰۰ دلار به ۱,۵۰۰,۰۰۰ دینار) را ثبت کنید تا هم‌زمان از صندوق مبدا کم و به صندوق مقصد اضافه شود.'
      },
      {
        label: 'فیلد هوشمند مبالغ',
        detail: 'هنگام وارد کردن مبالغ میلیونی، اعداد سه‌رقم‌سه‌رقم جدا می‌شوند و معادل حروفی (مثلاً «۲ میلیارد تومان») زیر آن نمایش داده می‌شود.'
      }
    ]
  },
  {
    id: 'donors',
    shortTitle: 'متبرعین و تبرعات',
    icon: 'i-lucide-heart-handshake',
    title: '۳. متبرعین و کمک‌های مردمی',
    intro: 'این بخش برای نگهداری سابقه کمک‌های هر خیر و محاسبه جمع کل تبرعات او به تفکیک ارز طراحی شده است.',
    bullets: [
      {
        label: 'مرحله ۱: افزودن متبرع جدید',
        detail: 'ابتدا نام و مشخصات فرد خیر را با دکمه «افزودن متبرع جدید» ثبت می‌کنید.'
      },
      {
        label: 'مرحله ۲: ثبت کمک روی نام متبرع',
        detail: 'هر بار که آن شخص کمکی انجام داد، روی دکمه «ثبت کمک» جلوی اسمش بزنید و مبلغ (دلار، دینار یا تومان) را وارد کنید تا جمع کل کمک‌های او به‌روز شود.'
      },
      {
        label: 'سوابق، چاپ رسید و حذف',
        detail: 'از دکمه «سوابق» می‌توانید تمام کمک‌های هر فرد را ببینید، رسید رسمی چاپ کنید یا با تاییدیه، مورد اشتباه را حذف کنید.'
      }
    ]
  },
  {
    id: 'open-accounts',
    shortTitle: 'اقساط، قرض و نسیه',
    icon: 'i-lucide-receipt-text',
    title: '۴. اقساط، قرض، طلب و فاکتورهای نسیه',
    intro: 'تمام معاملات نسیه، اقساطی و قرضی در این بخش با نوار پیشرفت تسویه و تاریخ سررسید نگهداری می‌شوند تا هیچ طلب یا بدهی فراموش نشود.',
    bullets: [
      {
        label: 'خرید و فروش قسطی وسایل',
        detail: 'برای خرید قسطی (مثل یخچال ۲ میلیاردی) یا فروش قسطی (مثل اجاق‌ها) پرونده باز می‌شود و هر بار با «ثبت پرداخت/دریافت قسط» مانده حساب و صندوق ارز به‌روز می‌شوند.'
      },
      {
        label: 'قرض بین موکب‌ها و یادآور سررسید',
        detail: 'اگر تاریخی به عنوان «سررسید» ثبت کنید، در زمان رسیدن موعد در بالای داشبورد هشدار نمایش داده می‌شود.'
      }
    ]
  },
  {
    id: 'inventory',
    shortTitle: 'خرید روزانه و انبار',
    icon: 'i-lucide-package',
    title: '۵. خرید روزانه، فاکتور چندقلمی و انبار کالا',
    intro: 'مدیریت ورود کالا (تکی یا فاکتور چندقلمی) و خروج کالا (مصرف پخت روزانه) در این بخش انجام می‌شود.',
    bullets: [
      {
        label: 'فاکتور خرید چندقلمی',
        detail: 'وقتی از یک مغازه چند قلم جنس (مثلاً گوجه، پیاز، سیب‌زمینی) با هم می‌خرید، در یک فاکتور ثبت کنید و وضعیت پرداخت (نقدی، نسیه یا علی‌الحساب) را مشخص کنید.'
      },
      {
        label: 'مصرف / پخت روزانه',
        detail: 'با ثبت مقدار مصرف پخت، موجودی واقعی انبار لحظه‌ای محاسبه می‌شود تا برای سال بعد خرید تکراری انجام نشود.'
      }
    ]
  },
  {
    id: 'report',
    shortTitle: 'گزارش پایان مراسم',
    icon: 'i-lucide-file-bar-chart',
    title: '۶. گزارش جامع پایان مراسم',
    intro: 'در صفحه «گزارش جامع پایان مراسم» خلاصه کل دخل و خرج سه‌ارزی، لیست متبرعین، وضعیت طلب و بدهی‌ها و مانده انبار در یک فرم رسمی آماده چاپ با نام و لوگوی موکب نمایش داده می‌شود.'
  },
  {
    id: 'settings',
    shortTitle: 'تنظیمات و امنیت',
    icon: 'i-lucide-shield-check',
    title: '۷. تنظیمات موکب، بکاپ، لاگ تغییرات و نصب روی موبایل (PWA)',
    bullets: [
      {
        label: 'تغییر رمز و کاربران',
        detail: 'مدیر می‌تواند از بخش کاربران رمز عبور خود و کاربر محدود را تغییر دهد یا کاربر جدید بسازد.'
      },
      {
        label: 'پشتیبان‌گیری و بازگردانی (JSON)',
        detail: 'هر زمان می‌توانید فایل کامل بکاپ اطلاعات را دانلود کرده یا در مواقع ضروری از همان بخش بازگردانی کنید.'
      },
      {
        label: 'نصب روی گوشی (PWA)',
        detail: 'در مرورگر موبایل با زدن «Add to Home Screen» آیکون موکب مثل اپلیکیشن روی صفحه گوشی نصب می‌شود.'
      }
    ]
  }
]

const scenarios = [
  {
    title: 'سناریو ۱: خرید قسطی یخچال ۲ میلیاردی و پرداخت قسط‌ها در ماه‌های بعد',
    steps: 'به صفحه «اقساط، قرض، طلب و فاکتور نسیه» بروید ← «ثبت پرونده جدید» ← نوع را «خرید قسطی وسایل» بگذارید ← مبلغ کل ۲,۰۰۰,۰۰۰,۰۰۰ تومان و پیش‌پرداخت (مثلاً ۲۰۰,۰۰۰,۰۰۰ تومان) را بزنید. ماه‌ها یا سال‌های بعد در همین کارت دکمه «ثبت پرداخت قسط» را بزنید تا از صندوق کسر و مانده حساب دقیق نشان داده شود.'
  },
  {
    title: 'سناریو ۲: قرض دادن ۲۰۰۰ دلار به موکب همسایه',
    steps: 'در صفحه «اقساط، قرض، طلب و فاکتور نسیه» ← «ثبت پرونده جدید» ← نوع «قرض دادن به موکب/شخص دیگر» ← مبلغ ۲۰۰۰ دلار و تاریخ سررسید را ثبت کنید. پول فوراً از صندوق دلار کسر می‌شود و تا زمان تسویه در لیست طلب‌های باز می‌ماند؛ با رسیدن سررسید، داشبورد هشدار می‌دهد.'
  },
  {
    title: 'سناریو ۳: خرید گوجه، پیاز و سیب‌زمینی از میوه‌فروشی به صورت علی‌الحساب',
    steps: 'در صفحه «خرید روزانه و انبار کالا» روی «فاکتور خرید چندقلمی» بزنید ← اقلام و مقدار هر کدام را اضافه کنید ← وضعیت پرداخت را روی «پرداخت جزئی / علی‌الحساب» بگذارید و مبلغ پرداختی فعلی را وارد کنید. کالاها وارد انبار می‌شوند، مبلغ پرداختی از صندوق کم می‌شود و باقی‌مانده بدهی در لیست فاکتورهای نسیه ثبت می‌شود.'
  },
  {
    title: 'سناریو ۴: پایان اربعین ۱۴۰۴ و شروع اربعین ۱۴۰۵ با انتقال مانده برنج',
    steps: 'وارد صفحه «مراسم‌ها و سال‌های مالی» شوید ← اربعین ۱۴۰۴ را «قفل» کنید تا دستکاری نشود ← روی «مراسم جدید» بزنید، اربعین ۱۴۰۵ را تعریف کنید و در گزینه «انتقال مانده کالاهای انبار»، اربعین ۱۴۰۴ را انتخاب کنید تا مانده برنج و اقلام دیگر به سال جدید منتقل شوند.'
  }
]

const roleRows = [
  { feature: 'ثبت دریافت/خرج ارزی، تبرع، خرید و مصرف انبار (در مراسم باز)', admin: 'بله', operator: 'بله' },
  { feature: 'ثبت و تسویه اقساط، قرض و فاکتور نسیه', admin: 'بله', operator: 'بله' },
  { feature: 'تغییر یا حذف تراکنش‌های ثبت‌شده', admin: 'بله', operator: 'خیر' },
  { feature: 'ایجاد، ویرایش و قفل/باز کردن مراسم‌ها', admin: 'بله', operator: 'خیر' },
  { feature: 'تغییر نام و لوگوی موکب و مدیریت کاربران/رمزها', admin: 'بله', operator: 'خیر' },
  { feature: 'دانلود و بازگردانی بکاپ و مشاهده لاگ تغییرات (Audit Log)', admin: 'بله', operator: 'خیر' }
]
</script>
