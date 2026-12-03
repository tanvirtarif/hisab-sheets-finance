# হিসাব (Hisab) — দৈনন্দিন আয়ব্যয় ওয়েব অ্যাপ (Google Sheets Powered)

Monefy অ্যাপের মতো আধুনিক, মিনিমাল ও ক্লিন দৈনন্দিন আয়ব্যয় হিসাব রাখার ওয়েব অ্যাপ — যার সম্পূর্ণ ডাটা আপনার নিজের **Google Sheet**-এ সংরক্ষিত থাকে।

## আপনার তৈরি করা Google Sheet ও Apps Script API
- **Spreadsheet**: [Hisab Finance Tracker](https://docs.google.com/spreadsheets/d/1krLfdTX7-s1Njc-NVXGu9dd0I2vLeDgIl_OJ-Ld6wcc/edit)
- **Spreadsheet ID**: `1krLfdTX7-s1Njc-NVXGu9dd0I2vLeDgIl_OJ-Ld6wcc`
- **Connected Apps Script Web App URL**: `https://script.google.com/macros/s/AKfycbwb4Ufbx7cWXPy2TP6QfOm60eH4pDmsZ1O0TC2vQlfIERoKuBnzhQYZLOtJ1JlK9dbS7Q/exec` (ইতিমধ্যেই `index.html`-এ ডিফল্ট হিসেবে সংযুক্ত)
- আগে থেকেই `Transactions`, `Accounts`, `Categories` এবং `Settings` — এই ৪টি ট্যাব ও ডিফল্ট অ্যাকাউন্ট/ক্যাটাগরি তৈরি করা আছে।

---

## প্রধান বৈশিষ্ট্যসমূহ

- **Monefy-স্টাইল ইন্টারঅ্যাক্টিভ ডোনাট চার্ট**: কেন্দ্রের ব্যালেন্স, আয় ও ব্যয়ের সারসংক্ষেপ এবং চারপাশে আইকনসহ ক্যাটাগরি ব্রেকডাউন।
- **Google Sheets ব্যাকএন্ড**: সব লেনদেন (`Transactions`), অ্যাকাউন্ট (`Accounts`), ক্যাটাগরি (`Categories`) ও সেটিংস (`Settings`) সরাসরি আপনার Google Sheet-এ সেভ ও সিঙ্ক হয়।
- **আলাদা আয় ও ব্যয় এন্ট্রি**: তারিখ, সময়, অ্যাকাউন্ট (আইকনসহ), ক্যাটাগরি (আইকনসহ) ও নোটসহ দ্রুত এন্ট্রি, এডিট ও ডিলিট।
- **একাধিক অ্যাকাউন্ট ম্যানেজমেন্ট ও ফিল্টার**: নগদ, বিকাশ, নগদ (MFS), ব্যাংক, কার্ড বা নিজের মতো যেকোনো অ্যাকাউন্ট আইকন ও রঙসহ যোগ করুন এবং অ্যাকাউন্ট অনুযায়ী পুরো অ্যাপ ফিল্টার করুন।
- **ক্যাটাগরি CMS**: আয় ও ব্যয়ের জন্য সম্পূর্ণ আলাদা ক্যাটাগরি তৈরি, এডিট ও ডিলিট করুন।
- **বিল্ট-ইন CMS**: অ্যাপ থেকেই দ্রুত এন্ট্রি, সার্চ, বাল্ক ডিলিট, অ্যাকাউন্ট ও ক্যাটাগরি পরিচালনা।
- **শক্তিশালী তারিখ ফিল্টার**: দিন, সপ্তাহ, মাস, বছর, কাস্টম ডেট রেঞ্জ এবং সব সময় — পূর্ববর্তী/পরবর্তী নেভিগেশনসহ।
- **স্মার্ট CSV ইমপোর্ট ও এক্সপোর্ট**: **Monefy**, **Money Manager**, **Wallet (BudgetBakers)**, **Spendee** অথবা যেকোনো কাস্টম CSV ফাইল কলাম ম্যাপিং ও লাইভ প্রিভিউসহ ইমপোর্ট করুন।

---

## ২ মিনিটে Google Sheet সিঙ্ক চালু করুন

আপনার Google Sheet ইতিমধ্যেই তৈরি করা আছে! শুধু Apps Script ডিপ্লয় করলেই লাইভ সিঙ্ক চালু হয়ে যাবে:

1. আপনার তৈরি করা **[Hisab Finance Tracker](https://docs.google.com/spreadsheets/d/1krLfdTX7-s1Njc-NVXGu9dd0I2vLeDgIl_OJ-Ld6wcc/edit)** শিটটি খুলুন।
2. মেনু থেকে **Extensions → Apps Script** ক্লিক করুন।
3. এডিটরের আগের কোড মুছে এই রিপোর [`Code.gs`](./Code.gs) ফাইলের পুরো কোড পেস্ট করে সেভ করুন (`Ctrl + S`)।
4. *(ঐচ্ছিক)* সরাসরি Apps Script থেকেই ওয়েব অ্যাপ চালাতে চাইলে **Files (`+`) → HTML** থেকে `index` তৈরি করে [`index.html`](./index.html)-এর কোড পেস্ট করুন।
5. উপরের ডানদিকে **Deploy → New deployment → Web app** ক্লিক করুন:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
6. **Deploy** করে পারমিশন অনুমোদন করুন এবং প্রাপ্ত **Web App URL** কপি করে অ্যাপের **Google Sheet** ট্যাবে পেস্ট করে **সংরক্ষণ ও কানেকশন টেস্ট** ক্লিক করুন!

---

## GitHub Pages-এ ফ্রি হোস্টিং
1. এই রিপোজিটরি GitHub-এ পুশ করার পর **Settings → Pages** এ যান।
2. **Source: Deploy from a branch** → Branch: `main` (`/ (root)`) সিলেক্ট করে Save করুন।
3. কয়েক সেকেন্ডের মধ্যেই আপনার নিজস্ব লাইভ ওয়েব অ্যাপ URL তৈরি হয়ে যাবে!
