# יד3 — הלוח החכם של ישראל 🇮🇱

## 📁 מבנה הקבצים — העלה את כולם ל-GitHub

```
yad3/
│
├── 🌐 FRONTEND (קבצי HTML)
│   ├── index.html          ← דף הבית הראשי
│   ├── login.html          ← כניסה והרשמה
│   ├── post-listing.html   ← פרסום מודעה
│   ├── listing.html        ← דף מודעה בודדת
│   ├── search.html         ← תוצאות חיפוש
│   └── profile.html        ← פרופיל משתמש
│
├── ⚙️ BACKEND (שרת Node.js)
│   ├── server.js           ← ה-API המלא
│   ├── package.json        ← חבילות Node.js
│   └── .env.example        ← תבנית הגדרות (שנה ל-.env)
│
└── 📖 README.md            ← המדריך הזה
```

---

## 🚀 הוראות התקנה — צעד אחר צעד

### שלב 1 — GitHub
1. פתח github.com
2. צור Repository בשם `yad3`
3. העלה את **כל** הקבצים

### שלב 2 — Supabase (מסד נתונים)
1. פתח supabase.com
2. צור Project חדש
3. העתק את Connection String

### שלב 3 — Railway (שרת)
1. פתח railway.app
2. חבר ל-GitHub → בחר yad3
3. הוסף Variables:
   - `DATABASE_URL` = [מ-Supabase]
   - `JWT_SECRET` = [מחרוזת אקראית]
   - `NODE_ENV` = production
4. בקר ב `/api/setup` לאתחול DB

### שלב 4 — Vercel (אתר)
1. פתח vercel.com
2. Import מ-GitHub → yad3
3. Deploy!

### שלב 5 — חבר Frontend לBackend
בכל קובץ HTML יש שורה:
```javascript
const API = 'https://YOUR-RAILWAY-URL/api';
```
החלף `YOUR-RAILWAY-URL` ב-URL שקיבלת מ-Railway

---

## 🔗 קישורים בין הדפים

| מדף | לדף | איך |
|-----|-----|-----|
| index.html | search.html | לחיצה על חיפוש |
| index.html | listing.html | לחיצה על מודעה |
| index.html | post-listing.html | כפתור "פרסם מודעה" |
| index.html | login.html | כפתור "כניסה" |
| listing.html | profile.html | לחיצה על "שלח הודעה" |

---

## 💡 עלות חודשית: ₪0 בהתחלה!

- GitHub: חינם
- Supabase: חינם עד 500MB
- Railway: חינם 500 שעות/חודש  
- Vercel: חינם לתמיד

---

## 📞 צריך עזרה?
שאל את Claude! 😄
