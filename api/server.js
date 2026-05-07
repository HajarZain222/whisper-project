import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB } from '../config/db.js';
import { notFound } from '../middleware/notFound.js';
import { errorHandler } from '../middleware/errorHandler.js';
import authRoutes from '../routes/authRoutes.js';
import userRoutes from '../routes/userRoutes.js';
import questionRoutes from '../routes/questionRoutes.js';
import feedRoutes from '../routes/feedRoutes.js';

// إعداد المسارات للملفات الثابتة (لأن الملف أصبح داخل مجلد api)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);

app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// الاتصال بقاعدة البيانات
await connectDB(); 

app.get('/health', (_req, res) => res.json({ ok: true }));

// المسارات (API Routes)
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/feed', feedRoutes);

// تقديم ملفات الفرونت إند من مجلد public
app.use(express.static(path.join(__dirname, '../public')));

// التعامل مع الأخطاء
app.use(notFound);
app.use(errorHandler);

// تصدير التطبيق لـ Vercel
export default app;