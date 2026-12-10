const uploadLimit = 1.5 * 1024 * 1024;

function fileSize(bytes) {
  if (bytes < 1024) return bytes + ' Б';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' КБ';
  return (bytes / 1024 / 1024).toFixed(2) + ' МБ';
}

function fileCard(file) {
  const changed = file.lastModified ? new Date(file.lastModified).toLocaleDateString('ru-RU') : '';
  return `<div class="file-upload__card">
    <div><b>${esc(file.name)}</b><span class="file-upload__size">${fileSize(file.size)}</span></div>
    <div><span class="file-upload__type">${esc(file.type || 'файл')}</span>${changed ? `<small>изменён ${changed}</small>` : ''}</div>
  </div>`;
}

function fileUpload(name, accept = '', current = null) {
  const id = 'upload-' + name + '-' + Math.random().toString(36).slice(2, 7);
  return `<div class="file-upload" data-upload>
    <input class="file-upload__input" id="${id}" type="file" name="${name}" ${accept ? `accept="${accept}"` : ''}>
    <label class="file-upload__zone" for="${id}">
      <span class="file-upload__grid" aria-hidden="true"></span>
      <strong>Загрузить файл</strong>
      <small>Перетащите файл сюда или нажмите, чтобы выбрать</small>
      <span class="file-upload__stage">
        <span class="file-upload__list">${current ? fileCard(current) : ''}</span>
        <span class="file-upload__box" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M12 16V4m0 0-5 5m5-5 5 5M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2"/></svg>
        </span>
        <span class="file-upload__ghost" aria-hidden="true"></span>
      </span>
    </label>
  </div>`;
}

function showPicked(input) {
  const root = input.closest('[data-upload]');
  const file = input.files[0];
  root.classList.toggle('has-file', Boolean(file));
  root.querySelector('.file-upload__list').innerHTML = file ? fileCard(file) : '';
}

function readUpload(input) {
  const file = input?.files?.[0];
  if (!file) return Promise.resolve(null);
  if (file.size > uploadLimit) return Promise.reject(new Error('Файл должен быть не больше 1,5 МБ.'));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, type: file.type, size: file.size, lastModified: file.lastModified, data: reader.result });
    reader.onerror = () => reject(new Error('Не удалось прочитать файл.'));
    reader.readAsDataURL(file);
  });
}

document.addEventListener('change', event => {
  if (event.target.matches('.file-upload__input')) showPicked(event.target);
});

for (const type of ['dragenter', 'dragover']) {
  document.addEventListener(type, event => {
    const root = event.target.closest?.('[data-upload]');
    if (!root) return;
    event.preventDefault();
    root.classList.add('is-dragging');
  });
}

document.addEventListener('dragleave', event => {
  const root = event.target.closest?.('[data-upload]');
  if (root && !root.contains(event.relatedTarget)) root.classList.remove('is-dragging');
});

document.addEventListener('drop', event => {
  const root = event.target.closest?.('[data-upload]');
  if (!root) return;
  event.preventDefault();
  root.classList.remove('is-dragging');
  const input = root.querySelector('.file-upload__input');
  if (!event.dataTransfer.files.length) return;
  const picked = new DataTransfer();
  picked.items.add(event.dataTransfer.files[0]);
  input.files = picked.files;
  showPicked(input);
});
