const sketch = require('sketch')

export function setKeychainPassword(service, account, password) {
  sketch.Settings.setSettingForKey(service + ':' + account, password)
}

export function getKeychainPassword(service, account) {
  return sketch.Settings.settingForKey(service + ':' + account) || null
}

export function deleteKeychainPassword(service, account) {
  sketch.Settings.setSettingForKey(service + ':' + account, null)
}

export function storeApiKey(provider, key) {
  return setKeychainPassword('io.ffsy.sketch2ai', `apikey_${provider}`, key)
}

export function retrieveApiKey(provider) {
  return getKeychainPassword('io.ffsy.sketch2ai', `apikey_${provider}`)
}

export function clearApiKey(provider) {
  return deleteKeychainPassword('io.ffsy.sketch2ai', `apikey_${provider}`)
}

export function storeConfig(key, value) {
  try {
    sketch.Settings.setSettingForKey(`config_${key}`, JSON.stringify(value))
    return true
  } catch (err) {
    return false
  }
}

export function retrieveConfig(key, defaultValue = null) {
  try {
    const raw = sketch.Settings.settingForKey(`config_${key}`)
    return raw ? JSON.parse(raw) : defaultValue
  } catch (err) {
    return defaultValue
  }
}
