import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import app from '../api/index';

const PORT = Number(process.env.PORT || 5000);
app.listen(PORT, () => {
  console.log(`Live API server running on http://localhost:${PORT}/api/v1`);
});
