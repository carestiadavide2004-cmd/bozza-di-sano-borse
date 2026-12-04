# Prepara il modello dello scontorno per il pannello (admin/scontorno/).
# Parte da isnet-general-use.onnx (rembg, licenza Apache 2.0 del modello DIS) e salva i pesi grandi a 8 bit per canale:
# si scaricano 44 MB invece di 176 MB; il pannello li riporta a 32 bit prima di usarli.
# Uso: python3 modello-scontorno.py <cartella con modelli/isnet-general-use.onnx> <cartella di uscita>
# Serve: pip install onnx numpy
import sys, json, numpy as np, onnx
from onnx import numpy_helper, external_data_helper
S=sys.argv[1]; OUT=sys.argv[2]
m = onnx.load(f'{S}/modelli/isnet-general-use.onnx')
q_parts=[]; idx=[]; qoff=0; foff=0
fp32_parts=[]
for t in m.graph.initializer:
  a = numpy_helper.to_array(t).astype(np.float32)
  if a.size < 4096:            # piccoli: restano dentro il file del modello
    continue
  ch = a.shape[0]; flat = a.reshape(ch, -1)
  sc = np.abs(flat).max(1) / 127.0; sc[sc == 0] = 1e-12
  q = np.clip(np.round(flat / sc[:, None]), -127, 127).astype(np.int8)
  q_parts.append(q.tobytes()); idx.append({'nome': t.name, 'n': int(a.size), 'ch': int(ch), 'q': qoff, 'f': foff, 's': sc.astype(np.float32).tolist()})
  qoff += q.size
  deq = (q.astype(np.float32) * sc[:, None]).reshape(a.shape)
  # il modello punta a un file esterno "isnet.pesi" (float32) che il browser ricostruisce
  t.ClearField('raw_data'); t.ClearField('float_data')
  t.data_location = onnx.TensorProto.EXTERNAL
  del t.external_data[:]
  for k, v in (('location', 'isnet.pesi'), ('offset', str(foff)), ('length', str(a.size * 4))):
    e = t.external_data.add(); e.key = k; e.value = v
  fp32_parts.append(deq.astype(np.float32).tobytes())
  foff += a.size * 4
onnx.save(m, f'{OUT}/isnet.onnx')
open(f'{OUT}/isnet.q8', 'wb').write(b''.join(q_parts))
# scale come float32 in un file a parte, indice leggero in JSON
scale = np.concatenate([np.array(i.pop('s'), np.float32) for i in idx])
so = 0
for i in idx: i['sc'] = so; so += i['ch']
open(f'{OUT}/isnet.scale', 'wb').write(scale.tobytes())
json.dump({'totale': foff, 'pezzi': [{k: v for k, v in i.items() if k != 'nome'} for i in idx]}, open(f'{OUT}/isnet.json', 'w'))
open(f'{S}/modelli/isnet.pesi', 'wb').write(b''.join(fp32_parts))   # solo per la prova in Python
print('tensori', len(idx), 'q8 MB', qoff/1e6, 'float MB', foff/1e6)
