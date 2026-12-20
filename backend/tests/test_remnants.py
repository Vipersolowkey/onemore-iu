from fastapi.testclient import TestClient
from app.main import create_app

def test_remnant_inventory_persists_and_used_is_terminal(tmp_path):
    client = TestClient(create_app(tmp_path))
    body = dict(name='Denim A',material='Denim',color='Blue',location='A1',length=170,width=110,source='job1')
    assert client.post('/api/v1/remnants',json={**body,'length':0}).status_code == 422
    row = client.post('/api/v1/remnants',json=body).json()
    path='/api/v1/remnants/'+row['id']
    assert row['status']=='available'
    assert client.patch(path,json={'status':'reserved'}).json()['status']=='reserved'
    restarted=TestClient(create_app(tmp_path))
    assert restarted.get(path).json()['status']=='reserved'
    assert restarted.patch(path,json={'status':'used'}).json()['status']=='used'
    assert restarted.patch(path,json={'status':'available'}).status_code==409
    assert restarted.get('/api/v1/remnants/unknown').status_code==404
