(() => {
  const notice = document.querySelector('.notice-content');
  const button = notice.querySelector('.export-button');
  const feedback = notice.querySelector('.export-feedback');
  const status = feedback.querySelector('[role="status"]');
  const preview = feedback.querySelector('a');
  let imageUrl;

  button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = '生成中…';
    preview.hidden = true;
    feedback.hidden = false;
    status.textContent = '正在生成公告长图。';

    const exportNotice = notice.cloneNode(true);
    exportNotice.classList.add('notice-content--export');
    exportNotice.setAttribute('aria-hidden', 'true');
    exportNotice.inert = true;
    exportNotice.querySelectorAll('[data-export-control]').forEach(control => control.remove());
    exportNotice.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
    const images = Array.from(exportNotice.querySelectorAll('img'));
    images.forEach(image => { image.loading = 'eager'; });
    document.body.append(exportNotice);

    try {
      await Promise.all([document.fonts.ready, ...images.map(image => image.decode())]);

      const image = await window.modernScreenshot.domToBlob(exportNotice, {
        type: 'image/png',
        scale: 2,
        maximumCanvasSize: 4096,
        font: false,
        style: { position: 'static', top: '', left: '' }
      });
      if (!image?.size) throw new Error('图片为空');

      if (imageUrl) URL.revokeObjectURL(imageUrl);
      imageUrl = URL.createObjectURL(image);
      const download = document.createElement('a');
      download.download = '11月27日更新公告.png';
      download.href = imageUrl;
      document.body.append(download);
      download.click();
      download.remove();

      preview.href = imageUrl;
      preview.hidden = false;
      status.textContent = '长图已生成。';
    } catch (error) {
      console.error('公告图片导出失败', error);
      status.textContent = '生成图片失败，请重试。';
    } finally {
      exportNotice.remove();
      button.textContent = '导出图片';
      button.disabled = false;
    }
  });
})();
