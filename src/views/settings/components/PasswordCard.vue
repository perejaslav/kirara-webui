<script setup lang="ts">
import { NCard, NSpace, NButton, NForm, NFormItem, NInput, NSpin, NText } from 'naive-ui'
import { usePasswordViewModel } from '../viewmodels/password.vm'

const { loading, formData, rules, handleSubmit } = usePasswordViewModel()
</script>

<template>
  <n-card title="Сменить пароль" class="settings-card">
    <div style="margin-bottom: 16px">
      <n-text>
        Задайте пароль для входа в WebUI. Если панель доступна извне — используйте сложный пароль.
      </n-text>
    </div>
    <n-spin :show="loading">
      <n-form
        :model="formData"
        :rules="rules"
        label-placement="left"
        label-width="120"
        require-mark-placement="right-hanging"
      >
        <n-form-item label="Текущий пароль" path="old_password">
          <n-input
            v-model:value="formData.old_password"
            type="password"
            show-password-on="click"
            placeholder="Введите Текущий пароль"
          />
          <template #feedback>
            <n-text depth="3">Введите текущий пароль</n-text>
          </template>
        </n-form-item>
        <n-form-item label="Новый пароль" path="new_password">
          <n-input
            v-model:value="formData.new_password"
            type="password"
            show-password-on="click"
            placeholder="Введите Новый пароль"
          />
          <template #feedback>
            <n-text depth="3">Новый пароль用于后续Войти，请妥善保管</n-text>
          </template>
        </n-form-item>
        <n-form-item label="Подтвердите новый пароль" path="confirm_password">
          <n-input
            v-model:value="formData.confirm_password"
            type="password"
            show-password-on="click"
            placeholder="请再разВходНовый пароль"
          />
          <template #feedback>
            <n-text depth="3">请再разВходНовый пароль以Подтвердить</n-text>
          </template>
        </n-form-item>
      </n-form>
      <div style="margin-top: 24px">
        <n-space justify="end">
          <n-button type="primary" :loading="loading" @click="handleSubmit"> Сменить пароль </n-button>
        </n-space>
      </div>
    </n-spin>
  </n-card>
</template>

<style scoped>
.settings-card {
  max-width: 800px;
  margin: 0 auto;
}
</style>
