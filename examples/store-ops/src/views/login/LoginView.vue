<script setup lang="ts">
import { shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { defineSchema } from '@bizkit/core'
import { BizButton, BizProForm, useForm } from '@bizkit/vue'
import { useUserStore } from '@/stores/user'

interface LoginForm {
  username: string
  password: string
}

// The demo accounts are filled in so the example opens with one click.
const schema = defineSchema<LoginForm>([
  { prop: 'username', label: '账号', defaultValue: 'admin', rules: [{ required: true }] },
  {
    prop: 'password',
    label: '密码',
    defaultValue: 'admin123',
    rules: [{ required: true }],
    fieldProps: { type: 'password', showPassword: true, autocomplete: 'current-password' }
  }
])

const route = useRoute()
const router = useRouter()
const store = useUserStore()
const form = useForm({ schema })
const submitting = shallowRef(false)

async function submit() {
  if (!(await form.validate())) return
  submitting.value = true
  try {
    await store.login({ ...form.model })
    await router.replace(String(route.query.redirect ?? '/'))
  } catch {
    // The request layer has shown the reason.
  } finally {
    submitting.value = false
  }
}

function useAccount(username: string, password: string) {
  form.setValue('username', username)
  form.setValue('password', password)
}
</script>

<template>
  <main class="login">
    <section class="login__card" aria-labelledby="login-title">
      <h1 id="login-title" class="login__title">连锁门店运营平台</h1>
      <p class="login__hint">演示环境：后端为本地模拟的 RuoYi 接口</p>
      <form @submit.prevent="submit">
        <BizProForm :form="form" label-position="top" />
        <BizButton
          type="primary"
          native-type="submit"
          block
          :loading="submitting"
          class="login__submit"
        >
          登录
        </BizButton>
      </form>
      <p class="login__accounts">
        体验账号：
        <button type="button" @click="useAccount('admin', 'admin123')">管理员 admin</button>
        <button type="button" @click="useAccount('zhangsan', '123456')">店长 zhangsan</button>
      </p>
    </section>
  </main>
</template>

<style scoped>
.login {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 16px;
  box-sizing: border-box;
  background: linear-gradient(160deg, #eef2ff, #f5f7fa 60%);
}

.login__card {
  width: 100%;
  max-width: 380px;
  padding: 32px;
  box-sizing: border-box;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  box-shadow: 0 12px 32px rgb(15 23 42 / 8%);
}

.login__title {
  margin: 0;
  font-size: 22px;
}

.login__hint {
  margin: 6px 0 24px;
  color: #6b7280;
  font-size: 13px;
}

.login__submit {
  margin-top: 8px;
}

.login__accounts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 20px 0 0;
  color: #6b7280;
  font-size: 13px;
}

.login__accounts button {
  padding: 2px 8px;
  color: var(--el-color-primary);
  font: inherit;
  background: var(--el-color-primary-light-9);
  border: 0;
  border-radius: 4px;
  cursor: pointer;
}
</style>
