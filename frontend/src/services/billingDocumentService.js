import API from './api';
const billingDocumentService = {
  getAll: async () => (await API.get('/billing-documents')).data.data,
  getById: async id => (await API.get('/billing-documents/' + id)).data.data,
  create: async data => (await API.post('/billing-documents', data)).data.data,
  updateStatus: async (id, status) => (await API.put('/billing-documents/' + id + '/status', { status })).data.data,
  downloadPdf: async id => (await API.get('/billing-documents/' + id + '/pdf', {
    responseType: 'arraybuffer', headers: { Accept: 'application/pdf' },
    transformResponse: [data => data],
  })).data,
};
export default billingDocumentService;
