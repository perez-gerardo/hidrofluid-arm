import * as dotenv from 'dotenv';
import * as path from 'path';
import { v2 as cloudinary } from 'cloudinary';

dotenv.config({ path: path.join(__dirname, '../.env') });

const config = {
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
};

console.log('Using Cloudinary Config:', {
  cloud_name: config.cloud_name,
  api_key: config.api_key ? '***' : 'missing',
  api_secret: config.api_secret ? '***' : 'missing',
});

cloudinary.config(config);

async function test() {
  try {
    console.log('Testing Ping...');
    const ping = await cloudinary.api.ping();
    console.log('Ping result:', ping);

    console.log('\nTesting Search API...');
    const searchRes = await cloudinary.search
      .expression('resource_type:image')
      .max_results(10)
      .execute();
    console.log('Search API returned', searchRes.resources?.length, 'resources');
    if (searchRes.resources?.length > 0) {
      console.log('First search asset publicId:', searchRes.resources[0].public_id);
      console.log('First search asset secure_url:', searchRes.resources[0].secure_url);
    }
  } catch (err) {
    console.error('Search API failed:', err);
  }

  try {
    console.log('\nTesting Admin API (api.resources)...');
    const resourcesRes = await cloudinary.api.resources({
      resource_type: 'image',
      type: 'upload',
      max_results: 10,
    });
    console.log('Admin API returned', resourcesRes.resources?.length, 'resources');
    if (resourcesRes.resources?.length > 0) {
      console.log('First admin asset publicId:', resourcesRes.resources[0].public_id);
      console.log('First admin asset secure_url:', resourcesRes.resources[0].secure_url);
    }
  } catch (err) {
    console.error('Admin API failed:', err);
  }
}

test();
