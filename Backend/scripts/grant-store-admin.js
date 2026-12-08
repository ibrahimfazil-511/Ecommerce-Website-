const path = require('node:path');
const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { createClient } = require('@supabase/supabase-js');

const userId = process.argv[2];
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;

async function grantStoreAdmin() {
  if (!userId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
    throw new Error('Command mein Supabase user ka valid UUID dein.');
  }

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Backend/.env mein SUPABASE_URL aur SUPABASE_SERVICE_ROLE_KEY set karein.');
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await supabase.auth.admin.getUserById(userId);

  if (error) throw error;
  if (!data.user) throw new Error('Is UUID ka Supabase user nahi mila.');
  if (!data.user.email_confirmed_at) {
    throw new Error('Pehle is account ka email verify karein, phir dobara chalayein.');
  }

  const prompt = readline.createInterface({ input: stdin, output: stdout });
  let confirmation;

  try {
    confirmation = await prompt.question(
      `${data.user.email} ko eklauta store admin banane ke liye GRANT type karein: `,
    );
  } finally {
    prompt.close();
  }

  if (confirmation !== 'GRANT') {
    console.log('Cancel kar diya; koi role change nahi hua.');
    return;
  }

  const { error: updateError } = await supabase.auth.admin.updateUserById(userId, {
    app_metadata: {
      ...(data.user.app_metadata || {}),
      store_role: 'admin',
    },
  });

  if (updateError) throw updateError;
  console.log('Admin role set ho gaya. Website se sign out karke dobara sign in karein.');
}

grantStoreAdmin().catch((error) => {
  console.error('Admin role set nahi ho saka:', error.message);
  process.exitCode = 1;
});
