const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

async function test() {
  console.log('Testing Supabase connection...');
  console.log('URL:', process.env.SUPABASE_URL);
  console.log('Key (first 20 chars):', process.env.SUPABASE_KEY.substring(0, 20) + '...');

  try {
    // Test 1: Simple query
    console.log('\n--- Test 1: Query controle_mensagens ---');
    const { data, error } = await supabase
      .from('controle_mensagens')
      .select('*')
      .limit(1);

    if (error) {
      console.error('ERROR:', error);
    } else {
      console.log('SUCCESS:', data);
    }

    // Test 2: With schema
    console.log('\n--- Test 2: Query with public schema ---');
    const { data: data2, error: error2 } = await supabase
      .from('controle_mensagens')
      .select('*')
      .limit(1);

    if (error2) {
      console.error('ERROR:', error2);
    } else {
      console.log('SUCCESS:', data2);
    }

    // Test 3: Check respostas_agente (this should work)
    console.log('\n--- Test 3: Query respostas_agente ---');
    const { data: data3, error: error3 } = await supabase
      .from('respostas_agente')
      .select('*')
      .limit(1);

    if (error3) {
      console.error('ERROR:', error3);
    } else {
      console.log('SUCCESS:', data3);
    }

  } catch (e) {
    console.error('EXCEPTION:', e);
  }
}

test();
