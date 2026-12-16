// web/src/auth 与 app/src/auth 中的 core.js、useAuth.js 内容相同，修改时请同步。
import { computed, onScopeDispose, reactive, ref, watch } from 'vue';
import { AuthError, normalizeCode, normalizeEmail } from './core.js';

const RESEND_SECONDS = 60;

export function useAuth(client) {
  const status = ref('checking'); // checking | guest | signedIn | offline
  const user = ref(null);
  const isNewUser = ref(null); // 仅在本次注册或登录后有值，恢复会话时为 null
  const expiresAt = ref(null);

  const mode = ref('login');
  const registering = computed(() => mode.value === 'register');
  const email = ref('');
  const password = ref('');
  const confirmPassword = ref('');
  const code = ref('');
  const sentTo = ref('');
  const errors = reactive({ email: '', password: '', confirmPassword: '', code: '', form: '' });
  const sending = ref(false);
  const submitting = ref(false);

  // 倒计时按截止时间计算，切到后台再回来也准确。冷却时间由后端按邮箱记录。
  const clock = ref(Date.now());
  const cooldowns = reactive({});
  const blockedUntil = reactive({ send: 0, register: 0, login: 0 });
  let timer;

  const secondsUntil = time => Math.max(0, Math.ceil(((time || 0) - clock.value) / 1000));
  const sendWait = computed(() => Math.max(
    secondsUntil(cooldowns[normalizeEmail(email.value)]), secondsUntil(blockedUntil.send)));
  const submitWait = computed(() => secondsUntil(blockedUntil[mode.value]));

  function tick() {
    clock.value = Date.now();
    const pending = [...Object.values(cooldowns), ...Object.values(blockedUntil)];
    if (pending.every(time => time <= clock.value)) {
      clearInterval(timer);
      timer = undefined;
    }
  }

  function waitFor(target, key, seconds) {
    target[key] = Date.now() + seconds * 1000;
    clock.value = Date.now();
    timer ??= setInterval(tick, 500);
  }

  onScopeDispose(() => clearInterval(timer));

  function clearErrors() {
    errors.email = errors.password = errors.confirmPassword = errors.code = errors.form = '';
  }

  function clearPrivateFields() {
    password.value = confirmPassword.value = code.value = sentTo.value = '';
    clearErrors();
  }

  function switchMode(next) {
    if (sending.value || submitting.value || next === mode.value) return;
    if (next !== 'login' && next !== 'register') return;
    clearPrivateFields();
    mode.value = next;
  }

  watch(email, value => {
    errors.email = errors.form = '';
    // 验证码只对收件邮箱有效，换邮箱后旧码作废。
    if (normalizeEmail(value) !== sentTo.value) {
      sentTo.value = '';
      code.value = '';
    }
  }, { flush: 'sync' });
  watch(password, () => { errors.password = errors.confirmPassword = errors.form = ''; }, { flush: 'sync' });
  watch(confirmPassword, () => { errors.confirmPassword = errors.form = ''; }, { flush: 'sync' });
  watch(code, () => { errors.code = errors.form = ''; }, { flush: 'sync' });

  function showError(error, action) {
    const { code: reason, retryAfter, message } = error instanceof AuthError ? error : new AuthError('UNKNOWN');
    if (reason === 'INVALID_EMAIL') errors.email = message;
    else if (reason === 'INVALID_PASSWORD') errors.password = message;
    else if (reason === 'INVALID_CODE' || reason === 'INVALID_CODE_FORMAT') errors.code = message;
    else if (reason === 'RATE_LIMITED') {
      const seconds = retryAfter || RESEND_SECONDS;
      waitFor(blockedUntil, action, seconds);
      errors.form = '请求太频繁，请约 ' + Math.ceil(seconds / 60) + ' 分钟后重试。';
    } else errors.form = message;
  }

  function requireEmail() {
    const address = normalizeEmail(email.value);
    if (!address) showError(new AuthError('INVALID_EMAIL'));
    return address;
  }

  async function sendCode() {
    if (!registering.value || sending.value || submitting.value || sendWait.value) return false;
    clearErrors();
    const address = requireEmail();
    if (!address) return false;
    sending.value = true;
    try {
      const { retryAfter } = await client.sendCode(address);
      waitFor(cooldowns, address, retryAfter);
      code.value = '';
      sentTo.value = address;
      return true;
    } catch (error) {
      if (error.code === 'CODE_COOLDOWN') {
        waitFor(cooldowns, address, error.retryAfter || RESEND_SECONDS);
        errors.form = '这个邮箱刚申请过验证码，请先查收邮件，或等倒计时结束后重新获取。';
      } else {
        // 邮件发送失败或被新码取代时，后端同样保留冷却时间。
        if (error.code === 'MAIL_UNAVAILABLE' || error.code === 'CODE_SUPERSEDED') {
          waitFor(cooldowns, address, RESEND_SECONDS);
        }
        showError(error, 'send');
      }
      return false;
    } finally {
      sending.value = false;
    }
  }

  async function submit() {
    if (submitting.value || sending.value || submitWait.value) return false;
    clearErrors();
    const address = requireEmail();
    const digits = normalizeCode(code.value);
    if (registering.value) {
      const length = Array.from(password.value).length;
      if (length < 8 || length > 128 || !password.value.trim()) showError(new AuthError('INVALID_PASSWORD'));
      if (password.value !== confirmPassword.value) errors.confirmPassword = '两次输入的密码不一致。';
      if (!digits) showError(new AuthError('INVALID_CODE_FORMAT'));
    } else if (!password.value) {
      errors.password = '请输入密码。';
    }
    if (!address || errors.password || errors.confirmPassword || errors.code) return false;
    submitting.value = true;
    try {
      const result = registering.value
        ? await client.register(address, digits, password.value)
        : await client.login(address, password.value);
      user.value = result.user;
      isNewUser.value = result.isNewUser;
      expiresAt.value = client.expiresAt();
      status.value = 'signedIn';
      clearPrivateFields();
      email.value = '';
      return true;
    } catch (error) {
      showError(error, mode.value);
      return false;
    } finally {
      submitting.value = false;
    }
  }

  async function restore() {
    status.value = 'checking';
    try {
      user.value = await client.restore();
      isNewUser.value = null;
      expiresAt.value = client.expiresAt();
      status.value = user.value ? 'signedIn' : 'guest';
    } catch {
      status.value = 'offline';
    }
  }

  function signOut() {
    client.signOut();
    user.value = null;
    isNewUser.value = null;
    expiresAt.value = null;
    clearPrivateFields();
    mode.value = 'login';
    status.value = 'guest';
  }

  return reactive({
    status, user, isNewUser, expiresAt, mode, registering, switchMode,
    email, password, confirmPassword, code, sentTo, errors, sending, submitting,
    sendWait, submitWait, sendCode, submit, restore, signOut,
  });
}
