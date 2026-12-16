import fs from 'node:fs';

const source = fs.readFileSync(new URL('./SchoolPcLogin.tsx', import.meta.url), 'utf8');
const portal = fs.readFileSync(new URL('./SaaSPortal.tsx', import.meta.url), 'utf8');

const requiredSnippets = [
  'if (!credential.trim())',
  'if (!requirePhone()) return',
  '演示登录可使用任意手机号和密码。',
  '演示登录可使用任意手机号和验证码。',
  'onClick={getDemoCode}',
  "const [view, setView] = useState<LoginView>('scan')",
  'onLogin(username);',
  'mode="login" onComplete={() => onLogin(\'\')}',
];

for (const snippet of requiredSnippets) {
  if (!source.includes(snippet)) {
    throw new Error(`PC 端演示登录缺少预期实现：${snippet}`);
  }
}

if (source.includes('DEMO_VERIFICATION_CODE')) {
  throw new Error('学校电脑端演示应接受任意验证码。');
}

if (source.includes("setView('verify')")) {
  throw new Error('学校电脑端演示账号密码登录应直接进入门户。');
}

if (!portal.includes('<SchoolPcLogin') || !portal.includes('onLoginSuccess(/[一-龥]/.test(trimmed)')) {
  throw new Error('学校电脑端应使用新登录页并保留演示教师名称处理。');
}

console.log('SaaS portal demo login assertions passed');
