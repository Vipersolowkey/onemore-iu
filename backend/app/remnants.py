"""Persistent fabric inventory, independent of the competition solver."""
import sqlite3
import uuid
from contextlib import closing
from pathlib import Path
from typing import Literal
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

class Remnant(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    material: str = Field(min_length=1,max_length=100)
    color: str = Field(max_length=80)
    location: str = Field(max_length=100)
    length: int = Field(gt=0, le=6000)
    width: int = Field(gt=0, le=1500)
    source: str = Field(max_length=200)

class Change(BaseModel):
    status: Literal["available","reserved","used"]

def remnant_router(path: Path):
    router=APIRouter(prefix="/api/v1/remnants")
    path.parent.mkdir(parents=True,exist_ok=True)
    def connect():
        con=sqlite3.connect(path)
        con.row_factory=sqlite3.Row
        return con
    with closing(connect()) as con:
        con.execute("""CREATE TABLE IF NOT EXISTS remnants (
            id TEXT PRIMARY KEY, name TEXT, material TEXT, color TEXT, location TEXT,
            length INTEGER, width INTEGER, source TEXT, status TEXT)""")
        con.commit()
    @router.get("")
    def list_remnants():
        with closing(connect()) as con:
            return [dict(row) for row in con.execute("SELECT * FROM remnants ORDER BY rowid DESC")]
    @router.get("/{remnant_id}")
    def read_remnant(remnant_id: str):
        with closing(connect()) as con:
            row=con.execute("SELECT * FROM remnants WHERE id=?", (remnant_id,)).fetchone()
            if row is None:
                raise HTTPException(404,"Không tìm thấy mảnh vải")
            return dict(row)
    @router.post("",status_code=201)
    def create_remnant(body: Remnant):
        record={"id":uuid.uuid4().hex,**body.model_dump(),"status":"available"}
        with closing(connect()) as con:
            con.execute("INSERT INTO remnants VALUES (:id,:name,:material,:color,:location,:length,:width,:source,:status)",record)
            con.commit()
        return record
    @router.patch("/{remnant_id}")
    def change_remnant(remnant_id: str,body: Change):
        with closing(connect()) as con:
            con.execute("BEGIN IMMEDIATE")
            row=con.execute("SELECT status FROM remnants WHERE id=?", (remnant_id,)).fetchone()
            if row is None:
                raise HTTPException(404,"Không tìm thấy mảnh vải")
            if row["status"]=="used" and body.status!="used":
                raise HTTPException(409,"Mảnh đã sử dụng")
            con.execute("UPDATE remnants SET status=? WHERE id=?",(body.status,remnant_id))
            con.commit()
        return read_remnant(remnant_id)
    return router
